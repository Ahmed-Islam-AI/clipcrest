import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { useNavigate } from "react-router"
import { cn } from "cn"
import {
  ArrowRightIcon, CheckIcon, ClockIcon, Link2Icon, MinusIcon, PlusIcon, ScissorsIcon, SlidersHorizontalIcon, TriangleAlertIcon,
  UploadIcon, UserIcon, XIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { newCreator } from "@/app/flags"
import { paths } from "@/app/paths"
import { CreatorAvatar } from "@/app/shell/bits"
import { refreshSync, useCreators, useStatus } from "@/app/sync"
import { toast } from "@/app/toast"
import type { Creator } from "@/app/types"
import { attach, batchMax, batchUsed, enterLink, makeClips, onLink, redraw, remove, starters, useDraft, type Draft, type JobOptions } from "./drafts"
import { fmt, fmtSize } from "./model"
import { Picker } from "./Picker"

type CreatorDefaults = { max_clips?: number; min_len?: number; max_len?: number; captions?: boolean; style?: string; layout?: string }

/**
 * The box that adds videos by link or file (APP-COMP, APP-UPL). Large on Home (`hero`), compact on All videos and on
 * a creator's Clips tab (`creator`: no creator picker, the option defaults come from that creator). Each page keeps
 * its own list of links and files.
 */
export function Composer({ hero, creator }: { hero?: boolean; creator?: Creator }) {
  const key = creator ? "c:" + creator.id : hero ? "overview" : "library"
  return <Box key={key} draftKey={key} hero={hero} creator={creator} />
}

function Box({ draftKey: key, hero, creator }: { draftKey: string; hero?: boolean; creator?: Creator }) {
  const A = useDraft(key)
  const status = useStatus()
  const creators = useCreators()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [open, setOpen] = useState(false)
  const c = creator as (Creator & CreatorDefaults) | undefined
  const [o, setO] = useState(() => ({
    max: String(c?.max_clips ?? 6), min: String(c?.min_len ?? 15), maxlen: String(c?.max_len ?? 60), captions: c?.captions !== false,
    style: c?.style ?? "bounce", layout: c?.layout ?? "blur", quality: "720", from: "", to: "",
  }))
  const [pick, setPick] = useState("") // the creator picker
  const [capsTouched, setCapsTouched] = useState(false)
  const set = (patch: Partial<typeof o>) => setO((x) => ({ ...x, ...patch }))

  const options = (): JobOptions => {
    const n = (v: string) => (v === "" ? null : Number(v))
    const r: JobOptions = { max_clips: n(o.max), min_len: n(o.min), max_len: n(o.maxlen), captions: o.captions, style: o.style, layout: o.layout, quality: n(o.quality) }
    if (n(o.from) !== null) r.range_start = Number(o.from) * 60
    if (n(o.to) !== null) r.range_end = Number(o.to) * 60
    return r
  }
  const who = creator?.id || pick
  const start = () =>
    makeClips(key, {
      input: input.current,
      who,
      options: options(),
      done: async (started, failed) => {
        if (!started) return
        await refreshSync()
        // Started from Home and still there: off to where the new videos are (APP-HOME-09)
        if (hero && !failed && /^\/app\/?$/.test(location.pathname)) navigate(who ? paths.creator(who) : paths.videos)
      },
    })
  const startRef = useRef(start)
  useLayoutEffect(() => {
    startRef.current = start
  })
  useEffect(() => {
    starters.set(key, () => startRef.current())
    return () => void starters.delete(key)
  }, [key])

  // Dragging files over the page lights the box up; dropping attaches them (APP-UPL-02)
  useEffect(() => {
    const dragover = (e: DragEvent) => {
      e.preventDefault()
      setOver(true)
    }
    const dragleave = () => setOver(false)
    const drop = (e: DragEvent) => {
      e.preventDefault()
      setOver(false)
      attach(key, e.dataTransfer?.files)
    }
    document.addEventListener("dragover", dragover)
    document.addEventListener("dragleave", dragleave)
    document.addEventListener("drop", drop)
    return () => {
      document.removeEventListener("dragover", dragover)
      document.removeEventListener("dragleave", dragleave)
      document.removeEventListener("drop", drop)
    }
  }, [key])

  // A link pasted on the landing page before signing up waits here (APP-ROUTE-11)
  useEffect(() => {
    if (!hero || !input.current) return
    let link: string | null = null
    try {
      link = sessionStorage.getItem("clipcrest_link")
      if (link) sessionStorage.removeItem("clipcrest_link")
    } catch {
      /* storage blocked (Q-27) */
    }
    if (!link) return
    input.current.value = link
    onLink(key, input.current)
    input.current.focus()
    toast("Your link is ready. Press Make clips.", "ok")
  }, [hero, key])

  const fileInput = useRef<HTMLInputElement>(null)
  const ready = A.files.length + A.links.filter((l) => l.state === "ok").length
  const used = batchUsed(A)
  const styles = Object.entries(status?.styles ?? {}), layouts = Object.entries(status?.layouts ?? {})
  const tile = "flex cursor-pointer flex-col gap-1.5 rounded-md p-1.5 pb-2 text-center text-xs font-semibold text-dim transition-colors outline-none enabled:hover:bg-line enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 aria-pressed:bg-brand-soft aria-pressed:text-brand-deep"
  const inner = hero ? "bg-muted" : "bg-background"

  return (
    <form
      id="addform"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        start()
      }}
      className={cn(
        "rounded-xl border text-left transition-colors",
        hero ? "mx-auto w-full max-w-[760px] border-line-2 bg-background" : "border-line-2 bg-muted",
        over ? "border-brand-deep bg-brand-soft" : "focus-within:border-brand-deep",
      )}
    >
      <div className="relative flex items-center">
        <Link2Icon className="pointer-events-none absolute left-4 size-5 text-faint" aria-hidden />
        <input
          ref={input}
          id="url"
          aria-label="Video link"
          autoComplete="off"
          placeholder={A.links.length || A.files.length ? "Paste another link" : "Paste a YouTube, Twitch or Kick video link"}
          onChange={(e) => onLink(key, e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && enterLink(key, e.currentTarget)) e.preventDefault()
          }}
          className={cn("w-full min-w-0 rounded-t-xl bg-transparent pr-4 pl-12 text-base text-foreground outline-none placeholder:text-faint", hero ? "h-15" : "h-14")}
        />
      </div>

      <Attachments A={A} draftKey={key} inner={inner} />
      {used > 0 && !A.busy && used < batchMax() && (
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => {
              const u = input.current
              if (u && !u.value) {
                u.focus()
                toast("Paste another link, or drop a file anywhere on the box.")
              } else fileInput.current?.click()
            }}
            className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-[13px] font-semibold text-dim transition-colors outline-none hover:bg-brand-soft hover:text-brand-deep focus-visible:outline-2 focus-visible:outline-ring"
          >
            <PlusIcon className="size-4" aria-hidden />
            Add another video
            <span className="ml-auto text-xs font-medium text-faint">{used} of {batchMax()}</span>
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3 min-[561px]:flex-nowrap">
        <input ref={fileInput} type="file" accept="video/*" multiple hidden onChange={(e) => {
          attach(key, e.currentTarget.files)
          e.currentTarget.value = "" // the same file can be picked again
        }} />
        <Chip onClick={() => fileInput.current?.click()} className={inner}>
          <UploadIcon aria-hidden />
          Upload video
        </Chip>
        {!creator && (
          <Picker
            label="File under creator"
            value={pick}
            chip={inner}
            items={[{ value: "", label: "No creator", icon: <UserIcon /> }, ...creators.map((x) => ({ value: x.id, label: x.name, icon: <CreatorAvatar c={x} className="size-6 rounded-md" /> }))]}
            onChange={(v) => {
              setPick(v)
              // the creator's own "Generate captions" setting, unless the switch was already changed (APP-COMP-14)
              if (!capsTouched) set({ captions: (creators.find((x) => x.id === v) as (Creator & CreatorDefaults) | undefined)?.captions !== false })
            }}
            extra={
              <>
                {!creators.length && <p className="mx-2.5 mt-1.5 mb-1 text-xs leading-normal text-dim">No creators yet. Add one to keep each streamer's clips, settings and accounts together.</p>}
                <button
                  type="button"
                  onClick={newCreator.open}
                  className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-md border-t border-line px-2.5 py-2 text-left text-[13px] font-semibold text-brand-deep transition-colors outline-none hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="grid size-6 place-items-center rounded-md bg-brand-soft" aria-hidden><PlusIcon className="size-3.5" /></span>
                  New creator
                </button>
              </>
            }
          />
        )}
        <Chip onClick={() => setOpen(!open)} aria-expanded={open} className={cn(inner, open && "bg-brand-soft! text-brand-deep!")}>
          <SlidersHorizontalIcon aria-hidden />
          Options
        </Chip>
        <span className="min-w-0 flex-1 truncate pr-1.5 text-right text-xs text-faint max-[560px]:hidden">or drop a video file here</span>
        <Button type="submit" variant="primary" disabled={A.busy} className="max-[560px]:h-[42px] max-[560px]:w-full">
          {A.busy ? <UploadIcon aria-hidden /> : A.queued ? <ClockIcon aria-hidden /> : <ScissorsIcon aria-hidden />}
          {A.busy ? "Sending…" : A.queued ? "Finding video…" : `Make clips${ready > 1 ? ` (${ready})` : ""}`}
        </Button>
      </div>

      {/* Options (APP-COMP-15..21): opens smoothly; while closed nothing in it can be reached */}
      <div inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="min-h-0 overflow-hidden">
          <div className="grid grid-cols-1 gap-2 px-3 pb-3 min-[641px]:grid-cols-2">
            <Group title="Clips" className={cn("min-[641px]:col-span-2", inner)}>
              <div className="grid grid-cols-3 gap-2 max-[420px]:grid-cols-1">
                <Stepper label="How many" value={o.max} min={1} max={20} step={1} onChange={(max) => set({ max })} bg={hero ? "bg-background" : "bg-muted"} />
                <Stepper label="Shortest" value={o.min} min={5} max={120} step={5} unit="s" onChange={(min) => set({ min })} bg={hero ? "bg-background" : "bg-muted"} />
                <Stepper label="Longest" value={o.maxlen} min={10} max={180} step={5} unit="s" onChange={(maxlen) => set({ maxlen })} bg={hero ? "bg-background" : "bg-muted"} />
              </div>
            </Group>
            <Group
              className={inner}
              title={
                <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span id={key + "-style"}>Caption style</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-foreground">
                    <input type="checkbox" checked={o.captions} onChange={(e) => {
                      setCapsTouched(true)
                      set({ captions: e.currentTarget.checked })
                    }} className="size-3.5 accent-brand-deep" />
                    Generate captions
                  </label>
                </span>
              }
            >
              <div role="group" aria-labelledby={key + "-style"} className="grid grid-cols-3 gap-2">
                {styles.map(([k, v]) => (
                  <button key={k} type="button" aria-pressed={o.style === k} disabled={!o.captions} onClick={() => set({ style: k })} className={cn(tile, hero ? "bg-background" : "bg-muted")}>
                    <CaptionPreview style={k} />
                    {v}
                  </button>
                ))}
              </div>
            </Group>
            <Group title="Layout" className={inner}>
              <div className="grid grid-cols-2 gap-2 min-[481px]:grid-cols-4 min-[641px]:grid-cols-2 min-[900px]:grid-cols-4">
                {layouts.map(([k, v]) => (
                  <button key={k} type="button" title={v} aria-pressed={o.layout === k} onClick={() => set({ layout: k })} className={cn(tile, hero ? "bg-background" : "bg-muted")}>
                    <LayoutPreview layout={k} />
                    {LAYOUT_SHORT[k] ?? v}
                  </button>
                ))}
              </div>
            </Group>
            <Group title="Video quality" className={inner}>
              <div role="group" aria-label="Video quality" className={cn("flex gap-1 rounded-lg p-1", hero ? "bg-background" : "bg-muted")}>
                {[["720", "720p", "Fast"], ["1080", "1080p", "Sharper, about 2x slower"]].map(([v, l, s]) => (
                  <button key={v} type="button" aria-pressed={o.quality === v} onClick={() => set({ quality: v })} className="group flex flex-1 cursor-pointer flex-col items-center gap-px rounded-md px-1.5 py-1.5 text-[13px] font-semibold text-dim transition-colors outline-none hover:bg-line hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-brand-soft aria-pressed:text-brand-deep">
                    {l}
                    <small className="text-[11px] font-medium text-faint group-aria-pressed:text-brand-deep/80">{s}</small>
                  </button>
                ))}
              </div>
            </Group>
            <Group title="Part of the video" className={inner}>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-dim">
                <Minutes label="From" aria="From minute" placeholder="start" value={o.from} onChange={(from) => set({ from })} bg={hero ? "bg-background" : "bg-muted"} />
                <ArrowRightIcon className="size-4 text-faint" aria-hidden />
                <Minutes label="To" aria="Up to minute" placeholder="end" value={o.to} onChange={(to) => set({ to })} bg={hero ? "bg-background" : "bg-muted"} />
              </div>
            </Group>
          </div>
        </div>
      </div>
    </form>
  )
}

const LAYOUT_SHORT: Record<string, string> = { blur: "Blurred fill", zoom: "Zoomed in", crop: "Fill screen", gameplay: "Gameplay + facecam" }

function Chip({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap text-dim transition-colors outline-none hover:bg-line hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_svg]:size-4",
        className,
      )}
    />
  )
}

function Group({ title, className, children }: { title: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0 rounded-lg p-3 pb-3.5", className)}>
      <div className="mb-2.5 text-xs font-semibold text-dim">{title}</div>
      {children}
    </div>
  )
}

/** − and + stay within the limits; typed values are left to the server to check (APP-COMP-16). */
function Stepper({ label, value, min, max, step, unit, onChange, bg }: {
  label: string; value: string; min: number; max: number; step: number; unit?: string; onChange: (v: string) => void; bg: string
}) {
  const by = (d: number) => onChange(String(Math.min(max, Math.max(min, (Number(value) || 0) + d * step))))
  const btn = cn("grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-foreground transition-colors outline-none hover:bg-brand hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3.5", bg === "bg-muted" ? "bg-background" : "bg-muted")
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-md px-2.5 pt-2.5 pb-2", bg)}>
      <span className="text-xs text-faint">{label}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="Less" onClick={() => by(-1)} className={btn}><MinusIcon /></button>
        <input
          type="number" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(e.currentTarget.value)}
          className="h-[30px] w-full min-w-0 flex-1 [appearance:textfield] rounded bg-transparent text-center text-xl font-bold text-foreground tabular-nums outline-none focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {unit && <i className="w-2.5 text-xs text-faint not-italic">{unit}</i>}
        <button type="button" aria-label="More" onClick={() => by(1)} className={btn}><PlusIcon /></button>
      </div>
    </div>
  )
}

function Minutes({ label, aria, placeholder, value, onChange, bg }: { label: string; aria: string; placeholder: string; value: string; onChange: (v: string) => void; bg: string }) {
  return (
    <label className="inline-flex items-center gap-1.5">
      {label}
      <input
        type="number" min={0} placeholder={placeholder} aria-label={aria} value={value} onChange={(e) => onChange(e.currentTarget.value)}
        className={cn("h-8 w-16 [appearance:textfield] rounded-md px-2 text-center text-foreground outline-none placeholder:text-faint focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-inner-spin-button]:appearance-none", bg)}
      />
      min
    </label>
  )
}

/**
 * How each caption style really looks (Q-03), taken from studio/render.py STYLES. The renderer writes colours as
 * ASS &HBBGGRR, so its "00F0FF" is RGB #FFF000. These are the clips' own colours, not the app palette.
 */
const CAPTION_LOOK: Record<string, { font: string; hl: string; upper: boolean }> = {
  bounce: { font: "font-poppins font-extrabold", hl: "#FFF000", upper: true }, // Poppins ExtraBold, active 00F0FF
  hype: { font: "font-anton", hl: "#FF3C3C", upper: true }, //                    Anton, active 3C3CFF
  clean: { font: "font-poppins font-extrabold", hl: "#FFD76B", upper: false }, // Poppins ExtraBold, active 6BD7FF
}

/** "CLIP THIS" in the style's font, with the spoken word lit up, white with a black outline as in the clip. */
export function CaptionPreview({ style }: { style: string }) {
  const s = CAPTION_LOOK[style] ?? { font: "font-bold", hl: "var(--brand)", upper: true }
  return (
    <span aria-hidden className={cn("flex h-[54px] items-center justify-center overflow-hidden rounded-md bg-frame text-sm leading-none whitespace-nowrap text-white [-webkit-text-stroke:0.6px_#000] [paint-order:stroke_fill]", s.font)}>
      {s.upper ? "CLIP" : "Clip"}&nbsp;<span style={{ color: s.hl }}>{s.upper ? "THIS" : "this"}</span>
    </span>
  )
}

/** A small phone showing where the video sits in each layout (studio/render.py LAYOUTS). */
export function LayoutPreview({ layout }: { layout: string }) {
  return (
    <span aria-hidden className="grid h-[54px] place-items-center rounded-md bg-frame">
      <span className="relative h-12 w-7 overflow-hidden rounded bg-frame-3">
        {layout !== "crop" && layout !== "gameplay" && <span className="absolute inset-0 bg-[linear-gradient(160deg,var(--brand-deep),var(--frame-2))] opacity-75 blur-[3px]" />}
        <span
          className={cn(
            "absolute bg-[linear-gradient(135deg,var(--brand),var(--brand-hi))]",
            layout === "crop" || layout === "gameplay" ? "inset-0" : layout === "zoom" ? "inset-x-[-6px] top-1/2 h-6 -translate-y-1/2" : "inset-x-0 top-1/2 h-4 -translate-y-1/2",
          )}
        />
        {layout === "gameplay" && <span className="absolute top-1 right-1 size-2.5 rounded-[2px] border border-frame bg-brand-soft" />}
      </span>
    </span>
  )
}

/** The links and files waiting to be sent, one row each (APP-COMP-06..10, APP-UPL-04, APP-UPL-07). */
function Attachments({ A, draftKey, inner }: { A: Draft; draftKey: string; inner: string }) {
  const has = !!A.note || A.links.length > 0 || A.files.length > 0
  const rm = (id: string, label: string) =>
    !A.busy && (
      <button type="button" aria-label={label} onClick={() => remove(draftKey, id)} className="grid size-[30px] shrink-0 cursor-pointer place-items-center rounded-md text-faint transition-colors outline-none hover:bg-bad-soft hover:text-bad focus-visible:outline-2 focus-visible:outline-ring">
        <XIcon className="size-3.5" />
      </button>
    )
  const row = cn("relative flex items-center gap-3 overflow-hidden rounded-lg p-2", inner)
  const pill = "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold max-[560px]:hidden [&_svg]:size-3.5"
  const thumb = "relative aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-frame max-[560px]:w-[88px]"
  const len = (s: string) => <span className="absolute right-1 bottom-1 rounded-md bg-frame/85 px-1.5 text-[11px] font-semibold text-white tabular-nums">{s}</span>
  return (
    <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none", has ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
      <div className="min-h-0 overflow-hidden">
        <div className="flex flex-col gap-2 px-3 pb-2">
          {A.note && (
            <div role="alert" className="flex items-center gap-3 rounded-lg bg-bad-soft px-3 py-2.5 text-[13px] text-bad">
              <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
              <span>{A.note}</span>
            </div>
          )}
          {A.links.map((l) => {
            if (l.state === "wait")
              return (
                <div key={l.id} className={row}>
                  <span className={cn(thumb, "animate-pulse bg-line motion-reduce:animate-none")} />
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="h-2.5 w-[62%] animate-pulse rounded-full bg-line motion-reduce:animate-none" />
                    <span className="h-2.5 w-[34%] animate-pulse rounded-full bg-line motion-reduce:animate-none" />
                  </span>
                  {rm(l.id, "Remove link")}
                </div>
              )
            if (l.state === "bad")
              return (
                <div key={l.id} className="flex items-center gap-3 rounded-lg bg-bad-soft px-3 py-2.5 text-[13px] text-bad">
                  <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{l.url}</b>
                    {l.msg}
                  </span>
                  {rm(l.id, "Remove link")}
                </div>
              )
            const i = l.info!
            return (
              <div key={l.id} className={row}>
                <span className={thumb}>
                  {i.thumb && <img src={i.thumb} alt="" className="size-full object-cover" />}
                  {!!i.duration && !i.is_live && len(fmt(i.duration))}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm font-semibold text-foreground" title={i.title}>{i.title}</b>
                  <span className="mt-0.5 block truncate text-xs text-faint">{i.uploader || "Video link"}</span>
                </span>
                {l.sending ? (
                  <span className={cn(pill, "min-w-[52px] justify-center bg-brand-soft text-brand-deep")}>Sending</span>
                ) : i.is_live ? (
                  <span className={cn(pill, "bg-live text-white")}><span className="size-1.5 animate-live rounded-full bg-current motion-reduce:animate-none" />Live now</span>
                ) : (
                  <span className={cn(pill, "bg-good-soft text-good")}><CheckIcon aria-hidden />Ready</span>
                )}
                {rm(l.id, "Remove " + i.title)}
              </div>
            )
          })}
          {A.files.map((f) => (
            <div key={f.id} className={row}>
              <span className={thumb}>
                <video
                  src={f.src + "#t=1"} muted preload="metadata" playsInline className="size-full object-cover"
                  onLoadedMetadata={(e) => {
                    if (f.dur) return
                    f.dur = e.currentTarget.duration
                    redraw()
                  }}
                />
                {!!f.dur && len(fmt(f.dur))}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm font-semibold text-foreground" title={f.file.name}>{f.file.name}</b>
                <span className="mt-0.5 block truncate text-xs text-faint">
                  {f.state === "error" ? <em className="text-bad not-italic">{f.err}</em> : fmtSize(f.file.size) + " · uploaded file"}
                </span>
              </span>
              {f.state === "up" ? (
                <span className={cn(pill, "min-w-[52px] justify-center bg-brand-soft text-brand-deep tabular-nums")}>{f.pct < 100 ? f.pct + "%" : "Starting"}</span>
              ) : f.state !== "error" && (
                <span className={cn(pill, "bg-good-soft text-good")}><CheckIcon aria-hidden />Ready</span>
              )}
              {rm(f.id, "Remove " + f.file.name)}
              {f.state === "up" && <i className="absolute bottom-0 left-0 h-[3px] bg-brand transition-[width] duration-200 motion-reduce:transition-none" style={{ width: f.pct + "%" }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
