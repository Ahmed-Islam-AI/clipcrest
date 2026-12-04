import { useState, type ComponentProps, type ReactNode } from "react"
import { Link, useNavigate } from "react-router"
import { cn } from "cn"
import { CircleDollarSignIcon, CopyIcon, DownloadIcon, PencilIcon, PlayIcon, ScissorsIcon, SendIcon, Trash2Icon, XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { send } from "@/app/api"
import { ask } from "@/app/confirm"
import { paths } from "@/app/paths"
import { refreshSync, useAccounts, useStatus } from "@/app/sync"
import { toast } from "@/app/toast"
import { Ideas, WhyClip } from "./Ideas"
import { attempt, busyClip, busyJob, clock, copyPostText, deleteClip, fmt, media, selection, useSelection, type VClip, type VJob } from "./model"

/** An icon-only button with its name as a tooltip. */
export function IconButton({ label, children, href, className, ...props }: { label: string; children: ReactNode; href?: string } & ComponentProps<"button">) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {href ? (
          <Button asChild variant="ghost" size="icon-sm" className={className}>
            <a href={href} aria-label={label}>{children}</a>
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="icon-sm" aria-label={label} className={className} {...props}>{children}</Button>
        )}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** One pill per account the clip went to or will go to; cancelled ones are left out (APP-VID-16). */
export function PostPills({ clip }: { clip: VClip }) {
  const posts = Object.values(clip.posts ?? {}).filter((p) => p.status !== "cancelled")
  if (!posts.length) return null
  return (
    <div className="flex flex-wrap gap-1">
      {posts.map((p, i) => {
        const variant = p.status === "posted" ? "ok" : p.status === "failed" ? "bad" : "warn"
        const text = `${p.account_name} · ${p.status === "scheduled" ? clock(p.due_at) : p.status}`
        return p.url ? (
          <Badge key={i} asChild variant={variant} className="hover:underline">
            <a href={p.url} target="_blank" rel="noopener">{text}</a>
          </Badge>
        ) : (
          <Badge key={i} variant={variant} title={p.error || undefined}>{text}</Badge>
        )
      })}
    </div>
  )
}

const CAMPAIGN_ASK = "Paste the link to this clip after you posted it (YouTube Short, Instagram reel, X or TikTok post):"

/**
 * Send the clip's posted link to a paid campaign on Earn (APP-EARN-02). Uses the clip's first post link; without
 * one, it asks for the link in the page (Q-13: the old page used the browser's own prompt). Drawn only when this
 * server has Earn.
 */
export function SendToCampaign({ clip }: { clip: VClip }) {
  const base = useStatus()?.earn_url
  const [asking, setAsking] = useState(false)
  const [link, setLink] = useState("")
  if (!base) return null
  const go = (url: string) => {
    window.open(base + "#submit=" + encodeURIComponent(url.trim()), "_blank", "noopener")
    toast("Opening Earn to send this clip", "ok")
  }
  const click = () => {
    const posted = Object.values(clip.posts ?? {}).map((p) => p.url).filter(Boolean)[0]
    if (posted) return go(posted)
    setLink("")
    setAsking(true)
  }
  return (
    <>
      <IconButton label="Send to a paid campaign" onClick={click}><CircleDollarSignIcon /></IconButton>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              setAsking(false)
              if (link.trim()) go(link) // empty: nothing to do
            }}
          >
            <DialogTitle>Send to a campaign</DialogTitle>
            <DialogDescription>{CAMPAIGN_ASK}</DialogDescription>
            <Input autoFocus aria-label="Link to the posted clip" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
            <DialogFooter>
              <Button type="button" onClick={() => setAsking(false)}>Cancel</Button>
              <Button type="submit" variant="primary">OK</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}


/** The clips of a video, as cards: 200px columns, two on phones (APP-VID-11). */
export function ClipGrid({ job, reverse }: { job: VJob; reverse?: boolean }) {
  if (!job.clips.length) return null
  const clips = reverse ? [...job.clips].reverse() : job.clips
  return (
    <div className="grid grid-cols-2 gap-2.5 @min-[640px]/main:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] @min-[640px]/main:gap-4">
      {clips.map((c) => <ClipCard key={c.id} job={job} clip={c} />)}
    </div>
  )
}

const making = (j: VJob, c: VClip) => (c.status === "rendering" ? "Making this clip…" : j.fetching ? "Waiting for the video to download…" : "Waiting its turn…")

/**
 * A clip as a 9:16 card (APP-VID-11..17): the cover opens the clip dialog; the score, length, hook, title, post
 * pills; select, download, copy, edit in the clip editor, send to a campaign, delete and Post. The dialog lives with
 * the card, so it closes by itself when the clip disappears.
 */
export function ClipCard({ job: j, clip: c }: { job: VJob; clip: VClip }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const picked = useSelection().has(`c:${j.id}:${c.id}`)
  const key = `c:${j.id}:${c.id}`
  const name = c.title || c.hook || ""
  return (
    <article className={cn("flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card transition-colors", picked ? "border-brand-deep" : "border-line hover:border-line-2")}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={"Open clip: " + name}
        className="group/shot @container relative block aspect-[9/16] cursor-pointer overflow-hidden bg-[linear-gradient(165deg,var(--frame-3),var(--frame)_70%)] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {c.status === "done" ? (
          <>
            <img src={media(j, c.cover) + "?v=" + (c.version ?? 0)} alt="" loading="lazy" className="size-full object-cover" />
            <span className="absolute bottom-2.5 left-2.5 grid size-[34px] place-items-center rounded-full bg-brand text-brand-ink transition-colors group-hover/shot:bg-brand-hi">
              <PlayIcon className="ml-0.5 size-4 fill-current" aria-hidden />
            </span>
          </>
        ) : c.status === "error" ? (
          <span className="absolute inset-0 grid place-items-center bg-bad-soft p-4 text-center text-[13px] font-medium text-bad">Could not make this clip. Open it to try again.</span>
        ) : (
          <span className="absolute inset-0 grid animate-pulse place-items-center p-4 text-center text-[13px] font-medium text-frame-dim motion-reduce:animate-none">{making(j, c)}</span>
        )}
        <span
          title="AI score"
          className={cn("absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums", (c.score ?? 0) >= 80 ? "bg-brand text-brand-ink" : (c.score ?? 0) >= 60 ? "bg-brand-line text-brand-ink" : "bg-background text-foreground")}
        >
          {c.score || "Hand"}
        </span>
        <span className="absolute top-2.5 right-2.5 rounded-md bg-frame/80 px-1.5 py-0.5 text-[11px] font-semibold text-frame-text tabular-nums">{fmt(c.end - c.start)}</span>
      </button>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[13px] font-semibold break-words text-foreground">{c.hook || "Untitled clip"}</p>
        <p className="line-clamp-2 text-[13px] break-words text-dim">{c.title}</p>
        <PostPills clip={c} />
        <div className="mt-auto flex flex-wrap items-center gap-0.5 pt-2">
          {!busyClip(c) && (
            <label title="Select this clip" className="grid size-8 cursor-pointer place-items-center rounded-md transition-colors hover:bg-muted">
              <input type="checkbox" checked={picked} onChange={(e) => selection.set(key, e.currentTarget.checked)} aria-label="Select this clip" className="size-4 cursor-pointer accent-brand-deep" />
            </label>
          )}
          {c.status === "done" && <IconButton label="Download" href={media(j, c.file) + "?download=1"}><DownloadIcon /></IconButton>}
          <IconButton label="Copy post text" onClick={() => copyPostText(c)}><CopyIcon /></IconButton>
          {!busyClip(c) && !busyJob(j) && (
            <IconButton label="Edit in editor" onClick={() => navigate(paths.editor(j.id, c.id), { state: { back: true } })}><PencilIcon /></IconButton>
          )}
          <SendToCampaign clip={c} />
          {!busyClip(c) && <IconButton label="Delete this clip" onClick={() => deleteClip(j, c)} className="hover:bg-bad-soft hover:text-bad"><Trash2Icon /></IconButton>}
          {c.status === "done" && <Button type="button" size="sm" onClick={() => setOpen(true)} className="ml-auto"><SendIcon />Post</Button>}
        </div>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>{open && <ClipEditor job={j} clip={c} />}</Dialog>
    </article>
  )
}

const field = "flex flex-col gap-1.5 text-[13px] font-medium text-dim"
const control = "h-9 w-full min-w-0 rounded-md border border-line-2 bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-brand-deep focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"

const heading = "text-xs font-semibold tracking-wide text-faint uppercase"

/**
 * The clip dialog (APP-CLIP): the clip on the left, at full height; on the right why it was picked, then two tabs,
 * Edit and Post, and a bar along the bottom that always shows the buttons. When the clip is re-made only the player
 * is replaced; what was typed in the form stays.
 */
function ClipEditor({ job: j, clip: c }: { job: VJob; clip: VClip }) {
  const status = useStatus()
  const accounts = useAccounts()
  const [f, setF] = useState(() => ({
    hook: c.hook ?? "", captions: c.captions !== false, style: c.style ?? "", layout: c.layout ?? "",
    title: c.title ?? "", description: c.description ?? "",
  }))
  const [tab, setTab] = useState("edit")
  const [accs, setAccs] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const path = `/api/jobs/${encodeURIComponent(j.id)}/clips/${encodeURIComponent(c.id)}`
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    await attempt(fn)
    setBusy(false)
  }
  const remake = () =>
    run(async () => {
      await send(path + "/render", { ...f, start: c.start, end: c.end })
      toast("Re-making the clip…", "ok")
      await refreshSync()
    })
  const post = (now: boolean) =>
    run(async () => {
      if (!accs.length) return toast("Tick at least one account first.", "bad")
      if (now && !(await ask("Post now?", `This clip goes to ${accs.length} account${accs.length > 1 ? "s" : ""} straight away.`, "Post now"))) return
      await send("/api/posts", { job: j.id, clip: c.id, accounts: accs, now })
      toast(now ? "Posting now" : "Added to the queue", "ok")
      await refreshSync()
    })

  // On a computer the dialog is as tall as the screen allows and the video column is exactly 9:16 of that, so the
  // video fills it with no empty bands. On a phone everything is one column that scrolls.
  const tall = "min-[901px]:h-[min(calc(100svh-32px),780px)]"
  return (
    <DialogContent showCloseButton={false} className={cn("flex max-h-[calc(100svh-32px)] flex-col gap-0 overflow-auto p-0 sm:max-w-[calc(100%-2rem)] min-[901px]:w-auto min-[901px]:flex-row min-[901px]:overflow-hidden", tall)}>
      <DialogTitle className="sr-only">{c.hook || "Untitled clip"}</DialogTitle>
      <DialogDescription className="sr-only">Watch, edit and post this clip</DialogDescription>
      <DialogClose asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Close" className="absolute top-3 right-3 z-10 bg-background">
          <XIcon />
        </Button>
      </DialogClose>
      <div key={c.status + (c.version ?? 0)} className={cn("grid shrink-0 place-items-center bg-frame max-[900px]:h-[60svh] min-[901px]:aspect-[9/16]", tall)}>
        {c.status === "done" ? (
          <video src={media(j, c.file) + "?v=" + (c.version ?? 0)} poster={media(j, c.cover) + "?v=" + (c.version ?? 0)} controls autoPlay playsInline className="block size-full object-contain" />
        ) : c.status === "error" ? (
          <p className="p-5 text-center text-[13px] text-bad">{c.error || "Could not make this clip."}</p>
        ) : (
          <p className="animate-pulse p-5 text-center text-[13px] font-medium text-frame-dim motion-reduce:animate-none">{making(j, c)}</p>
        )}
      </div>

      <div className="flex min-w-0 flex-col min-[901px]:min-h-0 min-[901px]:w-[440px]">
        <WhyClip c={c} className="px-5 pt-5 pr-14" />
        <Tabs value={tab} onValueChange={setTab} className="gap-0 min-[901px]:min-h-0 min-[901px]:flex-1">
          <TabsList className="mx-5 mt-4 w-auto">
            <TabsTrigger value="edit"><PencilIcon />Edit</TabsTrigger>
            <TabsTrigger value="post"><SendIcon />Post</TabsTrigger>
          </TabsList>

          <TabsContent value="edit" className="flex flex-col gap-5 overflow-auto p-5">
            <section className="flex flex-col gap-3">
              <h3 className={heading}>On the video</h3>
              <label className={field}>Big text<input className={control} value={f.hook} onChange={(e) => set({ hook: e.target.value })} /></label>
              <Ideas label="Big text ideas" options={c.hooks} value={f.hook} pick={(hook) => set({ hook })} />
              <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
                <label className={field}>Caption style
                  <select className={control} value={f.style} disabled={!f.captions} onChange={(e) => set({ style: e.target.value })}>
                    {Object.entries(status?.styles ?? {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className={field}>Layout
                  <select className={control} value={f.layout} onChange={(e) => set({ layout: e.target.value })}>
                    {Object.entries(status?.layouts ?? {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 self-start text-sm text-foreground">
                <input type="checkbox" checked={f.captions} onChange={(e) => set({ captions: e.target.checked })} className="size-4 accent-brand-deep" />
                Generate captions
              </label>
              {/* Start and end are changed in the clip editor, with the video, its words and a timeline */}
              {!busyJob(j) && (
                <DialogClose asChild>
                  <Link to={paths.editor(j.id, c.id)} state={{ back: true }} className="inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-brand-deep underline-offset-4 hover:underline">
                    <PencilIcon className="size-3.5" />Change start and end in the editor
                  </Link>
                </DialogClose>
              )}
            </section>

            <section className="flex flex-col gap-3 border-t border-line pt-5">
              <h3 className={heading}>Post text</h3>
              <label className={field}>Title<input className={control} value={f.title} onChange={(e) => set({ title: e.target.value })} /></label>
              <Ideas label="Title ideas" options={c.titles} value={f.title} pick={(title) => set({ title })} />
              <label className={field}>Description<textarea rows={3} className={cn(control, "h-auto resize-y py-2")} value={f.description} onChange={(e) => set({ description: e.target.value })} /></label>
            </section>
          </TabsContent>

          <TabsContent value="post" className="flex flex-col gap-4 overflow-auto p-5">
            <PostPills clip={c} />
            {accounts.length ? (
              <section className="flex flex-col gap-2">
                <h3 className={heading}>Post to</h3>
                {accounts.map((a) => (
                  <label key={a.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line-2 px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-muted has-checked:border-brand-deep has-checked:bg-brand-soft">
                    <input
                      type="checkbox" className="size-4 accent-brand-deep" checked={accs.includes(a.id)}
                      onChange={(e) => setAccs((x) => (e.target.checked ? [...x, a.id] : x.filter((y) => y !== a.id)))}
                    />
                    {a.label} · {a.name}
                  </label>
                ))}
                <p className="text-[13px] text-dim">The title and description from the Edit tab go with it.</p>
              </section>
            ) : (
              <p className="text-[13px] text-dim">No accounts connected yet. Connect one in Settings.</p>
            )}
          </TabsContent>
        </Tabs>

        {/* Always in view: the small tools on the left, the main button of the open tab on the right */}
        <div className="sticky bottom-0 mt-auto flex flex-wrap items-center gap-1 border-t border-line bg-background px-4 py-3">
          {c.status === "done" && <IconButton label="Download" href={media(j, c.file) + "?download=1"}><DownloadIcon /></IconButton>}
          <IconButton label="Copy post text" onClick={() => copyPostText(c)}><CopyIcon /></IconButton>
          <SendToCampaign clip={c} />
          <div className="ml-auto flex flex-wrap gap-2">
            {tab === "edit" ? (
              <Button type="button" variant="primary" disabled={busy} onClick={remake}><ScissorsIcon />Save and re-make clip</Button>
            ) : accounts.length ? (
              <>
                <Button type="button" disabled={busy} onClick={() => post(false)}>Add to queue</Button>
                <Button type="button" variant="primary" disabled={busy} onClick={() => post(true)}><SendIcon />Post now</Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </DialogContent>
  )
}
