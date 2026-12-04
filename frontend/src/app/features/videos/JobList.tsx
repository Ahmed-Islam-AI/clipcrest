import { useEffect, useState, type ReactNode } from "react"
import { useNavigate } from "react-router"
import { cn } from "cn"
import { CheckIcon, DownloadIcon, FilmIcon, Link2Icon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { send } from "@/app/api"
import { ask } from "@/app/confirm"
import { paths } from "@/app/paths"
import { refreshSync, useCreators, useSyncData } from "@/app/sync"
import { openFeedback, toast } from "@/app/toast"
import { ClipGrid, IconButton } from "./ClipCard"
import { LiveCard } from "./LiveCard"
import { attempt, busyJob, deleteJob, fmt, media, plural, selClips, selection, selParts, useSelection, useVJobs, zipDownload, type VJob } from "./model"

/** The empty-list box: the logo, a bold line and a sentence (APP-ERR-11). */
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-line-2 px-5 py-12 text-center text-dim">
      <img src="/brand/favicon.svg" alt="" className="mb-3 size-14" />
      <b className="text-[15px] font-semibold text-foreground">{title}</b>
      {children}
    </div>
  )
}

/**
 * Every video, newest first as the server sends them, each with its clips (APP-VID). Without `creatorId` this is
 * All videos: every creator's videos, live recordings drawn as live cards. With `creatorId` it is that creator's
 * Clips tab: only their videos, and no live recording (the creator page draws that one above its composer,
 * APP-VID-21). The selection bar is part of the list.
 */
export function JobList({ creatorId }: { creatorId?: string }) {
  const jobs = useVJobs()
  const list = creatorId ? jobs.filter((j) => j.creator === creatorId && j.status !== "live") : jobs
  useEffect(() => selection.prune(jobs), [jobs])
  return (
    <div className="flex flex-col gap-9">
      {!list.length ? (
        creatorId ? (
          <Empty title="No clips for this creator yet">Start recording their stream, or paste a link to one of their videos above.</Empty>
        ) : (
          <Empty title="No videos yet">Paste a link above and the studio will find the best moments and turn them into clips.</Empty>
        )
      ) : (
        list.map((j) => (j.status === "live" ? <LiveCard key={j.id} job={j} /> : <JobCard key={j.id} job={j} showCreator={!creatorId} />))
      )}
      <SelectionBar list={creatorId ? jobs.filter((j) => j.creator === creatorId) : jobs} />
    </div>
  )
}

/** One video: its header, progress or result, and its clips (APP-VID-04..17). */
export function JobCard({ job: j, showCreator }: { job: VJob; showCreator?: boolean }) {
  const creators = useCreators()
  const navigate = useNavigate()
  const picked = useSelection().has("j:" + j.id)
  const busy = busyJob(j)
  const name = j.title || j.source?.name || ""
  const who = showCreator && j.creator ? creators.find((c) => c.id === j.creator)?.name : ""
  const meta = [
    who, j.uploader, j.duration ? fmt(j.duration) + " long" : "", j.clips.length ? plural(j.clips.length, "clip") : "",
    j.took ? "made in " + fmt(j.took) : "", j.kind === "live" ? "recording, " + (j.stage ?? "").toLowerCase() : "",
  ].filter(Boolean).join(" · ")
  const pct = Math.round((j.progress ?? 0) * 100)
  const done = j.clips.filter((c) => c.status === "done")

  return (
    <section aria-labelledby={"job-" + j.id} className="flex flex-col gap-4">
      <div className="flex items-start gap-3.5">
        <span className="relative grid aspect-video w-32 shrink-0 place-items-center overflow-hidden rounded-lg bg-[linear-gradient(135deg,var(--frame-3),var(--frame))] text-frame-dim max-[560px]:w-24">
          {j.thumb ? <img src={media(j, "thumb.jpg")} alt="" loading="lazy" className="size-full object-cover" /> : j.source?.type === "file" ? <FilmIcon className="size-6" aria-hidden /> : <Link2Icon className="size-6" aria-hidden />}
          {!!j.duration && <span className="absolute right-1.5 bottom-1.5 rounded-md bg-frame/80 px-1.5 text-[11px] font-semibold text-frame-text tabular-nums">{fmt(j.duration)}</span>}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={"job-" + j.id} className="line-clamp-2 text-[15px] font-semibold break-words text-foreground">{name}</h3>
          {meta && <p className="mt-0.5 text-[13px] text-dim">{meta}</p>}
        </div>
        {!busy && (
          <div className="flex shrink-0 items-center gap-0.5">
            {j.status === "done" && j.kind !== "live" && (
              <Button type="button" size="sm" variant="ghost" onClick={() => navigate(paths.editor(j.id), { state: { back: true } })} title="Make a clip from any part of this video">
                <PlusIcon />New clip
              </Button>
            )}
            {done.length > 0 && (
              <IconButton label="Download all clips of this video" onClick={() => zipDownload(done.map((c) => j.id + "." + c.id))}><DownloadIcon /></IconButton>
            )}
            <IconButton label="Delete this video and its clips" onClick={() => deleteJob(j)} className="hover:bg-bad-soft hover:text-bad"><Trash2Icon /></IconButton>
            <label title="Select this video and its clips" className="grid size-8 cursor-pointer place-items-center rounded-md transition-colors hover:bg-muted">
              <input type="checkbox" checked={picked} onChange={(e) => selection.set("j:" + j.id, e.currentTarget.checked, j)} aria-label="Select this video" className="size-4 cursor-pointer accent-brand-deep" />
            </label>
          </div>
        )}
      </div>

      {busy && (
        <div className="flex max-w-[560px] flex-col gap-2.5">
          <div className="flex items-center gap-2.5">
            <Progress value={pct} aria-label="Progress" className="flex-1" />
            <b className="text-xs font-semibold text-dim tabular-nums">{pct}%</b>
          </div>
          {j.status === "running" && j.step ? <Steps job={j} /> : <p className="text-[13px] text-dim">{j.stage}{j.fetching ? " · downloading the video, " + j.fetching : ""}</p>}
        </div>
      )}
      {j.status === "done" && !j.clips.length && <p className="text-[13px] text-dim">{j.stage}</p>}
      {j.error && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-bad-soft px-3.5 py-2.5 text-[13px] text-bad">
          <span className="min-w-0 flex-1 break-words">{j.error}</span>
          <button type="button" onClick={() => openFeedback(`Video failed: ${name} | ${j.error}`)} className="cursor-pointer rounded font-semibold underline underline-offset-2 transition-colors outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            Report this
          </button>
        </div>
      )}
      {j.ai?.note && <p className="text-[13px] text-dim">{j.ai.note}</p>}
      <ClipGrid job={j} />
    </section>
  )
}

/* ---------------------------------------------------------------- the four steps (APP-VID-07) */
const STEPS = [["Get the audio", "Got the audio"], ["Get the transcript", "Transcript ready"], ["Pick the best moments", "Best moments picked"], ["Make the clips", "Clips made"]]

/** Each done step with how long it took; the step under way with what it is doing and a clock that keeps counting. */
function Steps({ job: j }: { job: VJob }) {
  const n = j.step ?? 0, took = j.step_took ?? [], count = (s: string) => j.clips.filter((c) => c.status === s).length
  return (
    <ol className="grid gap-2 text-[13px]">
      {STEPS.map(([todo, done], i) => {
        const k = i + 1
        const mark = "grid size-[18px] shrink-0 place-items-center rounded-full"
        if (k < n) {
          const picked = k === 3 && j.clips.length ? `Picked ${plural(j.clips.length, "moment")}` : done
          return (
            <li key={k} className="grid grid-cols-[18px_1fr_auto] items-center gap-x-2.5 text-dim">
              <span className={cn(mark, "bg-brand-soft text-brand-deep")}><CheckIcon className="size-3" aria-hidden /></span>
              <span>{picked}</span>
              <span className="text-xs font-medium tabular-nums">{fmt(took[i] || 0)}</span>
            </li>
          )
        }
        if (k > n)
          return (
            <li key={k} className="grid grid-cols-[18px_1fr_auto] items-center gap-x-2.5 text-faint">
              <span className={cn(mark, "border-[1.5px] border-line-2")} />
              <span>{todo}</span>
            </li>
          )
        const made = count("done"), making = count("rendering"), failed = count("error")
        const more = k < 4 ? [] : [j.fetching ? "Downloading the video: " + j.fetching : "",
          `${made} of ${j.clips.length} clips made${making ? ` · ${making} being made now` : ""}${failed ? ` · ${failed} could not be made` : ""}`]
        return (
          <li key={k} aria-current="step" className="grid grid-cols-[18px_1fr_auto] items-center gap-x-2.5 gap-y-0.5 font-semibold text-foreground">
            <span className={cn(mark, "animate-spin border-2 border-brand-deep border-r-transparent motion-reduce:animate-none")} />
            <span>{k < 4 ? j.stage : "Making the clips"}</span>
            <StepClock since={j.step_secs ?? 0} />
            {more.filter(Boolean).map((x) => <span key={x} className="col-start-2 col-end-4 text-[12.5px] font-normal text-dim">{x}</span>)}
          </li>
        )
      })}
    </ol>
  )
}

/** The step's clock, counted on from the moment the server's answer arrived (APP-SYNC-10). */
function StepClock({ since }: { since: number }) {
  const at = useSyncData().at
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return <span className="text-xs font-medium tabular-nums">{fmt(since + Math.max(0, now - (at || now)) / 1000)}</span>
}

/* ---------------------------------------------------------------- the selection bar (APP-VID-19) */
function SelectionBar({ list }: { list: VJob[] }) {
  const sel = useSelection()
  const jobs = useVJobs()
  if (!sel.size) return null
  const dl = selClips(sel, jobs)
  const bar = "border-frame-line bg-transparent text-frame-text hover:bg-frame-2 hover:border-frame-line"
  return (
    <div role="toolbar" aria-label="Selected items" className="surface-frame fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl bg-frame px-3.5 py-2.5 text-frame-text">
      <b className="mr-1.5 font-bold">{sel.size} selected</b>
      <Button size="sm" className={bar} onClick={() => selection.all(list)}>Select all</Button>
      <Button size="sm" variant="primary" disabled={!dl.length} onClick={() => zipDownload(dl)}>
        <DownloadIcon />Download{dl.length ? ` ${plural(dl.length, "clip")}` : ""}
      </Button>
      <Button size="sm" variant="danger" onClick={() => deleteSelected(sel)}><Trash2Icon />Delete</Button>
      <Button size="sm" className={bar} onClick={selection.clear}>Cancel</Button>
    </div>
  )
}

const deleteSelected = (sel: Set<string>) =>
  attempt(async () => {
    const { videos, clips } = selParts(sel)
    const what = [
      videos.length ? (videos.length === 1 ? "1 video with all its clips" : `${videos.length} videos with all their clips`) : "",
      clips.length ? plural(clips.length, "clip") : "",
    ].filter(Boolean).join(" and ")
    if (!(await ask("Delete what you selected?", `This removes ${what} for good. It cannot be undone.`, "Delete", true))) return
    const r = await send<{ videos: number; clips: number; skipped?: number }>("/api/bulk/delete", { videos, clips })
    selection.clear()
    await refreshSync()
    toast(`Deleted ${plural(r.videos, "video")} and ${plural(r.clips, "clip")}` + (r.skipped ? `. ${r.skipped} still being made were left alone.` : ""), "ok")
  })
