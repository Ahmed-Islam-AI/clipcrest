import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useLocation, useNavigate, useParams } from "react-router"
import { cn } from "cn"
import {
  ArrowLeftIcon, CloudDownloadIcon, CopyPlusIcon, CrosshairIcon, EraserIcon, PauseIcon, PlayIcon, Redo2Icon, RepeatIcon, RotateCcwIcon, ScanFaceIcon, ScissorsIcon,
  SplitIcon, Trash2Icon, TriangleAlertIcon, Undo2Icon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, ApiError, send } from "@/app/api"
import { usePage } from "@/app/page"
import { paths } from "@/app/paths"
import { PageBody } from "@/app/shell/bits"
import { refreshSync, useStatus } from "@/app/sync"
import { toast } from "@/app/toast"
import { IconButton } from "../videos/ClipCard"
import { CaptionPreview, LayoutPreview } from "../videos/Composer"
import { Ideas, WhyClip } from "../videos/Ideas"
import { CAPTION_LOOK, LAYOUT_SHORT } from "../videos/looks"
import { attempt, busyClip, busyJob, useVJobs, type VClip, type VJob } from "../videos/model"
import { CaptionsPanel, type Changer } from "./Captions"
import { Clock, Phone, type Box, type Mover, type Shot } from "./Preview"
import { Timeline, type Peaks, type Strip } from "./Timeline"
import {
  applyEdits, canMove, clamp, commit, cutsIn, keptLen, moveEdge, pieces, putBack, redo, removePiece, round, setKey, sideOf, split, stamp, undo, wordWindow,
  type Edge, type Edit, type History, type Key, type Limits, type Span, type Word,
} from "./time"

/** GET /api/jobs/{jid}/editor: what can be edited, and the video to preview it with. */
type Info = {
  duration: number; kind: string; width: number; height: number; min_len: number; max_len: number
  can_add: boolean; can_fetch: boolean; media: { url: string; from: number; to: number } | null; making: boolean; error: string | null
}
type Words = { words: Word[]; gaps: [number, number][] }
/** GET /api/jobs/{jid}/clips/{cid}/captions: the caption words as the clip would show them (before the changes). */
type Caps = { words: Word[]; exact: boolean }
/** GET /api/jobs/{jid}/speakers: who is talking when, as picture positions, and the two people for Split screen. */
type Speakers = { making: boolean; frame?: Key[]; split?: Box[] | null; split_shots?: Shot[]; people?: number; voices?: number; error?: string | null }

const enc = encodeURIComponent
/** A clip may run over at most this many seconds of the video, parts cut out included (the server says no beyond). */
const SPAN_MAX = 1200
/** A clip can have at most this many picture positions (studio/jobs.py MAX_KEYS). */
const MAX_KEYS = 200

/** `value`, once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Back to where the person came from (the editor was opened from a page in the app), or else to the video's list. */
function useBack(job: VJob | undefined) {
  const navigate = useNavigate()
  const state = useLocation().state as { back?: boolean } | null
  return () => (state?.back ? navigate(-1) : navigate(job?.creator ? paths.creator(job.creator) : paths.videos))
}

/**
 * The clip editor (/app/editor/<video>/<clip>): move a clip's start and end on the video's own clock, with a player,
 * a phone preview, a timeline, the words, and the clip's look and text. Without a clip it makes a new one from any
 * part of the video.
 */
export default function Editor() {
  const { jid = "", cid } = useParams()
  const job = useVJobs().find((j) => j.id === jid)
  const clip = cid ? job?.clips.find((c) => c.id === cid) : undefined
  const back = useBack(job)
  const q = useQuery({
    queryKey: ["editor", jid, cid ?? ""],
    queryFn: () => api<Info>(`/api/jobs/${enc(jid)}/editor${cid ? "?clip=" + enc(cid) : ""}`),
    enabled: !!job && (!cid || !!clip),
    // the preview copy is being made, or the clip is busy for a moment: ask again every 2 seconds
    refetchInterval: (x) => (x.state.data?.making || (x.state.error as ApiError | null)?.status === 409 ? 2000 : false),
  })
  usePage({
    title: cid ? "Edit clip" : "New clip",
    subtitle: job ? job.title || job.source?.name || "" : "",
    actions: <Button type="button" variant="ghost" onClick={back}><ArrowLeftIcon />Back</Button>,
  })

  const gone = (text: string) => (
    <PageBody>
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-line p-5 text-sm text-dim">
        {text}
        <Button asChild><Link to={paths.videos}>Go to All videos</Link></Button>
      </div>
    </PageBody>
  )
  if (!job) return gone("This video is not here any more.")
  if (cid && !clip) return gone("This clip is not here any more.")
  if (!q.data) {
    if (q.error && (q.error as ApiError).status !== 409) return gone(q.error.message)
    return <PageBody><p className="animate-pulse text-sm text-dim motion-reduce:animate-none">{q.error ? q.error.message : "Opening the editor…"}</p></PageBody>
  }
  return <Workspace key={jid + "/" + (cid ?? "")} info={q.data} job={job} clip={clip} back={back} />
}

function Workspace({ info, job, clip, back }: { info: Info; job: VJob; clip?: VClip; back: () => void }) {
  const status = useStatus()
  const qc = useQueryClient()
  const media = info.media
  const dur = info.duration || media?.to || clip?.end || 0
  // a recording, or a video whose link cannot be downloaded again: only the part that is here can be used
  const L: Limits = info.can_fetch || !media
    ? { lo: 0, hi: dur, min: info.min_len, max: info.max_len }
    : { lo: media.from, hi: media.to, min: info.min_len, max: info.max_len }
  // the times the editor opened with, and everything the person changes (one value, so undo covers all of it)
  const [opened] = useState<Span>(() => {
    if (clip) return { start: clip.start, end: clip.end }
    const s = media ? media.from : 0
    return { start: s, end: Math.min(L.hi, s + clamp(30, L.min, L.max)) }
  })
  const [h, setH] = useState<History<Edit>>(() => {
    const cuts = clip?.cuts ?? []
    return { past: [], now: { ...opened, splits: [...new Set(cuts.flat())], cuts, frame: clip?.frame ?? [], caps: clip?.caption_edits ?? {} }, future: [] }
  })
  const ed = h.now, span: Span = ed
  const cuts = useMemo(() => cutsIn(ed.cuts, ed), [ed])
  const pcs = useMemo(() => pieces(ed, ed.splits, ed.cuts), [ed])
  const len = keptLen(ed, ed.cuts) // the finished clip's length: what is cut out does not count
  const [active, setActive] = useState<Edge>("start")
  const [sel, setSel] = useState<{ a: number; b: number } | null>(null) // the chosen piece of the clip
  const [selKey, setSelKey] = useState<number | null>(null) // the chosen picture position (its time)
  const piece = (sel && pcs.find((q) => q.a === sel.a && q.b === sel.b)) || null
  const keyNow = ed.frame.find((k) => k.t === selKey) ?? null
  const o = job.options ?? {}
  const [f, setF] = useState(() => ({
    hook: clip?.hook ?? "", title: clip?.title ?? "", description: clip?.description ?? "",
    captions: (clip ? clip.captions : o.captions) !== false, style: clip?.style || o.style || "bounce", layout: clip?.layout || o.layout || "blur",
  }))
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x }))
  const [vid, setVid] = useState<HTMLVideoElement | null>(null)
  const player = useRef<HTMLVideoElement | null>(null) // the same element, for moving its time
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const stopAt = useRef<number | null>(null)
  const base = `/api/jobs/${enc(job.id)}`

  // A change is one undo step; a drag (or typing in a box) is `grab`, then `live` as it goes, then `drop`: one step.
  const grabbed = useRef<Edit | null>(null)
  const change = (fn: (e: Edit) => Edit) => setH((x) => commit(x, fn(x.now)))
  const grab = () => {
    grabbed.current = h.now
  }
  const live = (fn: (e: Edit) => Edit) => setH((x) => ({ ...x, now: fn(x.now) }))
  const drop = () => {
    const from = grabbed.current
    grabbed.current = null
    if (from) setH((x) => commit(x, x.now, from))
  }
  const edits: Changer = { change, grab, live, drop }
  // the longest the clip may run from start to end: the longest clip plus what is cut out of it, at most SPAN_MAX
  const lim = (e: Edit): Limits => ({ ...L, max: Math.min(SPAN_MAX, L.max + (e.end - e.start - keptLen(e, e.cuts))) })

  /* ------------------------------------------------ the words, the loudness */
  const [viewWin, setViewWin] = useState(() => wordWindow((span.start + span.end) / 2, dur))
  const spanWin = wordWindow((span.start + span.end) / 2, dur)
  const words = (w: { from: number; to: number }) => ({
    queryKey: ["editor", job.id, "words", w.from, w.to],
    queryFn: () => api<Words>(`${base}/words?from=${w.from}&to=${w.to}`),
    enabled: w.to > w.from,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
  const viewWords = useQuery(words(viewWin)).data
  const spanWords = useQuery(words(spanWin)).data
  const peaks = useQuery({
    queryKey: ["editor", job.id, "peaks", clip?.id ?? "", media?.from, media?.to],
    queryFn: () => api<Peaks>(`${base}/peaks${clip ? "?clip=" + enc(clip.id) : ""}`),
    enabled: !!media && !info.making,
    staleTime: Infinity,
  }).data

  // The caption words: for a clip as the server would caption it (asked again once the times stop moving); for a
  // new clip, the words heard. Around a clip whose times just moved, the words heard fill in until the answer comes.
  const settled = useSettled(`${round(span.start)},${round(span.end)}`, 400)
  const caps = useQuery({
    queryKey: ["editor", job.id, "captions", clip?.id ?? "", settled],
    queryFn: async () => {
      const [a, b] = settled.split(",")
      return { ...(await api<Caps>(`${base}/clips/${enc(clip!.id)}/captions?start=${a}&end=${b}`)), a: Number(a), b: Number(b) }
    },
    enabled: !!clip && !clip.fetching,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: false,
  }).data
  const capWords = useMemo(() => {
    const heard = spanWords?.words ?? []
    const all = caps ? [...heard.filter((w) => w.s < caps.a - 0.05 || w.s >= caps.b), ...caps.words].sort((x, y) => x.s - y.s) : heard
    return applyEdits(all, ed.caps)
  }, [caps, spanWords, ed.caps])
  const strip = useQuery({
    queryKey: ["editor", job.id, "filmstrip", clip?.id ?? "", media?.from, media?.to],
    queryFn: () => api<Strip>(`${base}/filmstrip${clip ? "?clip=" + enc(clip.id) : ""}`),
    enabled: !!media && !info.making,
    staleTime: Infinity,
    retry: false,
    // the pictures are being made: ask again every 2 seconds (the editor works meanwhile)
    refetchInterval: (x) => (x.state.data?.making ? 2000 : false),
  }).data

  // "Load this part" finished: the clip has a new piece of video, so the preview, words and loudness load again.
  // (While it downloads the editor route answers 409, so it is not asked; the sync data says when it is done.)
  const fetching = !!clip?.fetching
  const was = useRef(fetching)
  useEffect(() => {
    if (was.current && !fetching) void qc.invalidateQueries({ queryKey: ["editor", job.id] })
    was.current = fetching
  }, [fetching, qc, job.id])

  /* ------------------------------------------------ the player */
  // While it plays: jump over the parts that are cut out, and stop at the clip's end for "Play the clip".
  const cutsRef = useRef(cuts)
  useLayoutEffect(() => {
    cutsRef.current = cuts
  })
  useEffect(() => {
    if (!vid || !media) return
    let raf = 0
    const tick = () => {
      const t = media.from + vid.currentTime
      const cut = cutsRef.current.find(([a, b]) => t >= a && t < b)
      if (stopAt.current !== null && t >= stopAt.current) {
        stopAt.current = null
        vid.pause()
      } else if (cut) vid.currentTime = cut[1] - media.from
      raf = vid.paused ? 0 : requestAnimationFrame(tick)
    }
    const on = () => {
      setPlaying(!vid.paused)
      cancelAnimationFrame(raf)
      if (!vid.paused) tick()
    }
    vid.addEventListener("play", on)
    vid.addEventListener("pause", on)
    return () => {
      cancelAnimationFrame(raf)
      vid.removeEventListener("play", on)
      vid.removeEventListener("pause", on)
    }
  }, [vid, media])
  const has = (t: number) => !!media && t >= media.from && t <= media.to
  const seek = (t: number) => {
    if (player.current && media && has(t)) player.current.currentTime = t - media.from
  }
  // A newly loaded video opens on the clip's first frame, not on the video's first one.
  const toStart = useEffectEvent(() => seek(span.start))
  useEffect(() => {
    if (!vid || !media) return
    const go = () => toStart()
    if (vid.readyState >= 1) go()
    else vid.addEventListener("loadedmetadata", go, { once: true })
    return () => vid.removeEventListener("loadedmetadata", go)
  }, [vid, media])
  const toggle = () => {
    if (!vid) return
    stopAt.current = null
    if (vid.paused) vid.play().catch(() => {})
    else vid.pause()
  }
  const playClip = () => {
    if (!vid || !has(span.start)) return toast("That part of the video is not downloaded yet.")
    seek(span.start)
    stopAt.current = span.end
    vid.play().catch(() => {})
  }
  const playhead = () => (vid && media ? media.from + vid.currentTime : null)

  /* ------------------------------------------------ changing start and end */
  const setEdge = (edge: Edge, t: number) => change((e) => ({ ...e, ...moveEdge(e, edge, t, lim(e)) }))
  const atPlayhead = (edge: Edge) => {
    const t = playhead()
    if (t === null) return toast("Play the video to the spot first.")
    setActive(edge)
    setEdge(edge, t)
  }
  const nudge = (d: number) => setEdge(active, span[active] + d)
  const ai = clip && typeof clip.ai_start === "number" && typeof clip.ai_end === "number" ? { start: clip.ai_start, end: clip.ai_end! } : null
  const blank: Edit = { ...(ai ?? opened), splits: [], cuts: [], frame: [], caps: {} } // what "Start over" goes back to

  /* ------------------------------------------------ cutting out the middle */
  const choosePiece = (q: { a: number; b: number } | null) => {
    setSel(q && { a: q.a, b: q.b })
    setSelKey(null)
  }
  const splitHere = () => {
    const t = playhead()
    if (t === null) return toast("Play the video to the spot first.")
    const next = split(ed, t)
    if (!next) return toast(t <= span.start || t >= span.end ? "Move the player inside the clip to split it there." : "That is too close to another split.")
    change(() => next)
  }
  const removeIt = () => {
    if (keyNow) {
      change((e) => ({ ...e, frame: e.frame.filter((k) => k.t !== keyNow.t) }))
      return setSelKey(null)
    }
    if (!piece || piece.removed) return
    const next = removePiece(ed, piece.a, piece.b)
    if (next === ed) return toast("At least one part of the clip has to stay.")
    if (keptLen(next, next.cuts) < L.min - 0.005) return toast(`A clip has to keep at least ${L.min} seconds.`)
    if (next.cuts.length > 100) return toast("A clip can have at most 100 parts cut out.")
    change(() => next)
  }
  const putItBack = () => piece && change((e) => ({ ...e, cuts: putBack(e.cuts, piece.a, piece.b) }))

  /* ------------------------------------------------ where the picture sits */
  const canPos = !!media && canMove(f.layout, info.width, info.height)
  const posNote = !media ? ""
    : canPos && f.layout === "split" ? "In two-person shots one person is on top and the other below. In close-ups the picture follows the talker, and you can move it as in Fill screen."
    : canPos ? "Drag the picture in the phone sideways to choose what it shows at this moment."
    : info.width <= info.height ? "This video is upright or square, so the whole picture already fits and can't be moved sideways."
    : "The Blurred fill layout shows the whole picture, so there is nothing to move sideways."
  const mover: Mover = {
    begin: () => {
      const t = playhead()
      if (t !== null && ed.frame.length >= MAX_KEYS && !ed.frame.some((k) => Math.abs(k.t - t) <= 0.05)) toast(`A clip can have at most ${MAX_KEYS} picture positions.`)
      grab()
    },
    set: (x) => {
      const t = playhead()
      if (t !== null) live((e) => {
        const frame = setKey(e.frame, t, x)
        return frame.length > MAX_KEYS ? e : { ...e, frame }
      })
    },
    end: drop,
  }

  // Space, I, O, the arrows, Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z); never while typing
  const keys = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement
    if (el.closest?.("input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog], [role=listbox]")) return
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey
    if (mod && (k === "z" || k === "y")) {
      e.preventDefault()
      setH(k === "y" || e.shiftKey ? redo : undo)
    } else if (mod || e.altKey || el.closest?.("[data-keys=own]")) return
    else if (k === " " && !el.closest?.("button, a, [role=checkbox]")) {
      e.preventDefault()
      toggle()
    } else if (k === "i" || k === "o") atPlayhead(k === "i" ? "start" : "end")
    else if (k === "s") splitHere()
    else if ((k === "delete" || k === "backspace") && (keyNow || (piece && !piece.removed))) {
      e.preventDefault()
      removeIt()
    }
    else if (k === "arrowleft" || k === "arrowright") {
      e.preventDefault()
      nudge((k === "arrowleft" ? -1 : 1) * (e.shiftKey ? 1 : 0.1))
    }
  }
  const keysRef = useRef(keys)
  useLayoutEffect(() => {
    keysRef.current = keys
  })
  useEffect(() => {
    const on = (e: KeyboardEvent) => keysRef.current(e)
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [])

  /* ------------------------------------------------ following the speaker */
  // The server finds the faces and who is talking (it takes a few seconds), then the picture follows whoever talks.
  // The two people it found (shot by shot) are kept for Split screen; without them the server finds them when the
  // clip is made.
  const wide = info.width > info.height
  const [boxes, setBoxes] = useState<Box[] | null>(() => clip?.split ?? null)
  const [shots, setShots] = useState<Shot[] | null>(() => clip?.split_shots ?? null)
  const [finding, setFinding] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const follow = async () => {
    const t = times()
    const url = `${base}/speakers?${clip ? "clip=" + enc(clip.id) + "&" : ""}start=${t.start}&end=${t.end}`
    setFinding(true)
    try {
      let r = await api<Speakers>(url)
      // still working: ask again every 1.5 seconds (the answer is kept on the server, so asking is cheap)
      while (r.making && alive.current) {
        await new Promise((ok) => setTimeout(ok, 1500))
        r = await api<Speakers>(url)
      }
      if (!alive.current) return
      if (r.error) return toast(r.error, "bad")
      const frame = (r.frame ?? []).slice(0, MAX_KEYS)
      change((e) => ({ ...e, frame }))
      setSelKey(null)
      if (r.split?.length === 2) {
        setBoxes(r.split)
        setShots(r.split_shots ?? null)
      }
      const n = r.people ?? 0
      toast(n ? `Following ${n} ${n === 1 ? "person" : "people"}` : "No faces found, so the picture stays centred.", n ? "ok" : "")
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "bad")
    } finally {
      if (alive.current) setFinding(false)
    }
  }

  /* ------------------------------------------------ saving */
  const outside = media ? span.start < media.from - 0.05 || span.end > media.to + 0.05 : info.can_fetch
  const spanOk = span.end - span.start <= SPAN_MAX + 0.005
  const lenOk = len >= L.min - 0.005 && len <= L.max + 0.005 && spanOk
  const clipBusy = !!clip && (busyClip(clip) || fetching)
  const blocked = busyJob(job) ? "This video is still being worked on. Wait until it is done." : clipBusy ? "This clip is being made right now. Wait until it is done." : ""
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    await attempt(fn)
    setBusy(false)
  }
  const times = () => ({ start: Math.round(span.start * 100) / 100, end: Math.round(span.end * 100) / 100 })
  // the look, and the cuts, picture positions and caption changes (contract v2)
  const look = {
    style: f.style, layout: f.layout, captions: f.captions,
    cuts: cuts.map(([a, b]) => [round(a), round(b)]), frame: ed.frame, caption_edits: ed.caps,
    // Split screen: the two people found here; left out, the server finds them when it makes the clip
    ...(f.layout === "split" && boxes ? { split: boxes, ...(shots?.length ? { split_shots: shots } : {}) } : {}),
  }
  const remake = () =>
    run(async () => {
      await send(`${base}/clips/${enc(clip!.id)}/render`, { ...times(), ...look, hook: f.hook, title: f.title, description: f.description })
      toast("Re-making the clip…", "ok")
      await refreshSync()
      back()
    })
  const addNew = () =>
    run(async () => {
      // empty text is left out: the server copies the clip's, or the AI writes it
      const text = Object.fromEntries(Object.entries({ hook: f.hook, title: f.title, description: f.description }).filter(([, v]) => v.trim()))
      await send(`${base}/clips`, { ...times(), ...look, ...text, ...(clip ? { from_clip: clip.id } : {}) })
      toast(clip ? "Making the new clip…" : "Making your clip…", "ok")
      await refreshSync()
      back()
    })
  const load = () =>
    run(async () => {
      await send(`${base}/clips/${enc(clip!.id)}/extend`, times())
      toast("Downloading this part of the video…", "ok")
      await refreshSync()
    })
  const gap = f.captions && spanWords?.gaps.some(([a, b]) => a < span.end && b > span.start)

  const styles = Object.entries(status?.styles ?? {}), layouts = Object.entries(status?.layouts ?? {})
  const tile = "flex cursor-pointer flex-col gap-1.5 rounded-md bg-muted p-1.5 pb-2 text-center text-xs font-semibold text-dim transition-colors outline-none enabled:hover:bg-line enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 aria-pressed:bg-brand-soft aria-pressed:text-brand-deep"
  const field = "flex flex-col gap-1.5 text-[13px] font-medium text-dim"
  const control = "h-9 w-full min-w-0 rounded-md border border-line-2 bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-brand-deep focus-visible:outline-2 focus-visible:outline-ring"

  return (
    <div className="mx-auto grid max-w-[1600px] grid-cols-1 items-start gap-5 px-4 pt-4 pb-16 @min-[640px]/main:px-6 min-[1180px]:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-4 min-[700px]:flex-row min-[700px]:items-start">
          <div className="relative grid aspect-video min-w-0 flex-1 place-items-center overflow-hidden rounded-lg bg-frame">
            {media && !info.making && !info.error ? (
              <video
                key={media.url + media.from + media.to}
                ref={(el) => {
                  player.current = el
                  setVid(el)
                }}
                // a new piece after "Load this part" has the same address: the times make the browser load it again
                src={media.url + (media.url.includes("?") ? "&" : "?") + `v=${media.from}-${media.to}`}
                playsInline
                preload="auto"
                aria-label="Video preview"
                onClick={toggle}
                className="size-full cursor-pointer object-contain"
              />
            ) : (
              <p className={cn("max-w-md p-5 text-center text-[13px] text-frame-dim", info.making && "animate-pulse motion-reduce:animate-none")}>
                {info.error ? <span className="text-frame-text">{info.error}</span>
                  : info.making ? "Getting the preview ready… This takes a moment the first time."
                  : info.can_fetch ? "This part of the video is not downloaded yet, so there is no preview. Pick the start and end by the words below; the part is downloaded when you save."
                  : "There is no video to preview here."}
              </p>
            )}
          </div>
          <div className="mx-auto flex w-[150px] shrink-0 flex-col gap-1.5 min-[700px]:w-[min(220px,28%)]">
            <Phone
              vid={vid} from={media?.from ?? 0} src={{ w: info.width, h: info.height }} layout={f.layout} facecam={clip?.facecam} split={boxes} shots={shots}
              hook={f.hook} captions={f.captions} style={f.style} words={capWords} span={span} cuts={cuts} frame={ed.frame} move={mover}
            />
            {f.layout === "split" && wide && !boxes && (
              <p className="text-xs text-faint">The two people are found when the clip is made. Press Follow the speaker to see them now.</p>
            )}
          </div>
        </div>

        <div role="toolbar" aria-label="Player and clip" className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="primary" size="sm" disabled={!vid} onClick={toggle} aria-keyshortcuts="Space">
            {playing ? <PauseIcon /> : <PlayIcon />}{playing ? "Pause" : "Play"}
          </Button>
          <Button type="button" size="sm" disabled={!vid} onClick={playClip}><RepeatIcon />Play the clip</Button>
          {media && <Clock vid={vid} from={media.from} className="px-1.5 text-[13px] font-semibold text-foreground" />}
          <span className="flex-1" />
          <Button type="button" size="sm" disabled={!vid} onClick={() => atPlayhead("start")} aria-keyshortcuts="I" title="Set the start where the video is now (I)">Start here</Button>
          <Button type="button" size="sm" disabled={!vid} onClick={() => atPlayhead("end")} aria-keyshortcuts="O" title="Set the end where the video is now (O)">End here</Button>
          <IconButton label="Undo" disabled={!h.past.length} onClick={() => setH(undo)} aria-keyshortcuts="Control+Z"><Undo2Icon /></IconButton>
          <IconButton label="Redo" disabled={!h.future.length} onClick={() => setH(redo)} aria-keyshortcuts="Control+Y"><Redo2Icon /></IconButton>
        </div>

        <div role="toolbar" aria-label="Cut and position" className="-mt-2 flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" disabled={!vid} onClick={splitHere} aria-keyshortcuts="S" title="Split the clip where the video is now (S). Then choose a part on the timeline to remove it.">
            <SplitIcon />Split
          </Button>
          {piece && !piece.removed && (
            <Button type="button" size="sm" variant="danger" onClick={removeIt} aria-keyshortcuts="Delete"><Trash2Icon />Remove this part</Button>
          )}
          {piece?.removed && <Button type="button" size="sm" onClick={putItBack}><Undo2Icon />Put it back</Button>}
          {keyNow && canPos && (
            <Button type="button" size="sm" variant="danger" onClick={removeIt} aria-keyshortcuts="Delete"><EraserIcon />Remove this position</Button>
          )}
          {canPos && ed.frame.length > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => { change((e) => ({ ...e, frame: [] })); setSelKey(null) }} title="Remove every picture position: the picture sits in the middle again">
              <CrosshairIcon />Centre again
            </Button>
          )}
          {wide && (f.layout === "crop" || f.layout === "split") && (
            <Button
              type="button" size="sm" disabled={finding} onClick={follow}
              title="Find who is talking and move the picture to them. The positions it sets can be moved or removed like any other."
            >
              <ScanFaceIcon className={cn(finding && "animate-pulse motion-reduce:animate-none")} />{finding ? "Finding who's talking…" : "Follow the speaker"}
            </Button>
          )}
        </div>
        {posNote && <p className="-mt-2 text-xs text-faint">{posNote}</p>}

        <Timeline
          dur={dur} span={span} L={L} active={active} words={viewWords?.words ?? []} gaps={viewWords?.gaps ?? []} peaks={peaks}
          media={media} canFetch={info.can_fetch} vid={vid} setActive={setActive}
          onGrab={grab}
          onMove={(edge, t) => {
            live((e) => ({ ...e, ...moveEdge(e, edge, t, lim(e)) }))
            if (vid?.paused) seek(t) // the previews show the frame under the handle
          }}
          onDrop={drop}
          onWord={(w) => {
            const edge = sideOf(w, span)
            setActive(edge)
            setEdge(edge, edge === "start" ? w.s : w.e)
            seek(w.s)
          }}
          seek={(t) => {
            seek(t)
            choosePiece(null)
          }}
          pieces={pcs} selPiece={piece}
          onPiece={(q, t) => {
            choosePiece(q)
            seek(t)
          }}
          keys={canPos ? ed.frame : []} selKey={keyNow?.t ?? null}
          onKey={(k) => {
            setSelKey(k.t)
            setSel(null)
            seek(k.t)
          }}
          strip={strip}
          onView={(c) => setViewWin((w) => {
            const n = wordWindow(c, dur)
            return n.from === w.from && n.to === w.to ? w : n
          })}
        />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-dim">
          <span>Start <b className="font-semibold text-foreground tabular-nums">{stamp(span.start)}</b></span>
          <span>End <b className="font-semibold text-foreground tabular-nums">{stamp(span.end)}</b></span>
          <span>
            Length <b className={cn("font-semibold tabular-nums", lenOk ? "text-foreground" : "text-bad")}>{len.toFixed(1)} s</b>
            {cuts.length > 0 && ` (${cuts.length} ${cuts.length === 1 ? "part" : "parts"} cut out)`}
          </span>
          {ai && (
            <Button
              type="button" size="sm" variant="ghost" disabled={ai.start === span.start && ai.end === span.end}
              title="Puts back the AI's start and end. Cuts, picture positions and caption changes stay."
              onClick={() => change((e) => ({ ...e, ...ai }))}
            >
              <RotateCcwIcon />Reset to AI suggestion
            </Button>
          )}
          <Button
            type="button" size="sm" variant="ghost" disabled={JSON.stringify(blank) === JSON.stringify(ed)}
            title={`Puts back ${ai ? "the AI's start and end" : "the start and end it opened with"} and removes every cut, picture position and caption change.`}
            onClick={() => {
              change(() => blank)
              choosePiece(null)
            }}
          >
            <EraserIcon />Start over
          </Button>
        </div>
        <p className="text-xs text-faint max-[700px]:hidden">
          Drag the handles, or click a word to move the nearer end there. Keys: Space play or pause, I start here, O end here,
          ← → move the chosen end by 0.1 s (with Shift 1 s), S split where the video is, Delete remove the chosen part,
          Ctrl+Z undo, Ctrl+Y redo.
        </p>
        {!spanOk && <Note bad>A clip can run over at most {SPAN_MAX / 60} minutes of the video, parts cut out included. Move the start or end closer.</Note>}
        {!lenOk && spanOk && <Note bad>A clip must be {L.min} to {L.max} seconds long{cuts.length ? ", not counting the parts cut out" : ""}. This one is {len.toFixed(1)} s.</Note>}
        {len > 180 && lenOk && <Note>Longer than 3 minutes: YouTube posts it as a normal video, not a Short.</Note>}
        {gap && <Note>Part of this clip is not transcribed yet. Its captions are made when you save.</Note>}
        {outside && (
          fetching ? <Note pulse>Downloading this part of the video… The preview updates when it is done.</Note>
            : clip ? (
              <Note>
                Part of this clip is not downloaded yet, so it can't be watched here. It is downloaded when you save, or load it now to watch it.
                <Button type="button" size="sm" disabled={busy || !!blocked} onClick={load} className="ml-2"><CloudDownloadIcon />Load this part</Button>
              </Note>
            ) : <Note>That part of the video is downloaded when you make the clip.</Note>
        )}
        {clip?.fetch_error && !fetching && <Note bad>{clip.fetch_error}</Note>}
      </div>

      <aside aria-label="Clip settings" className="flex min-w-0 flex-col gap-3.5 rounded-xl border border-line p-4 min-[1180px]:sticky min-[1180px]:top-[70px]">
        {clip && (
          <section aria-label="Why this clip" className="border-b border-line pb-3.5">
            <h2 className="mb-2 text-[13px] font-semibold text-dim">Why this clip</h2>
            <WhyClip c={clip} />
          </section>
        )}
        <Tabs defaultValue="look">
          <TabsList className="w-full">
            <TabsTrigger value="look">Look and text</TabsTrigger>
            <TabsTrigger value="captions">Captions</TabsTrigger>
          </TabsList>
          <TabsContent value="look" className="flex flex-col gap-3.5 pt-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="ed-style" className="text-[13px] font-semibold text-dim">Caption style</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-foreground">
                <input type="checkbox" checked={f.captions} onChange={(e) => set({ captions: e.target.checked })} className="size-4 accent-brand-deep" />
                Generate captions
              </label>
            </div>
            <div role="group" aria-labelledby="ed-style" className="grid grid-cols-3 gap-2">
              {styles.map(([k, v]) => (
                <button key={k} type="button" aria-pressed={f.style === k} disabled={!f.captions} onClick={() => set({ style: k })} className={tile}>
                  <CaptionPreview style={k} />{v}
                </button>
              ))}
            </div>
            <h2 id="ed-layout" className="text-[13px] font-semibold text-dim">Layout</h2>
            <div role="group" aria-labelledby="ed-layout" className="grid grid-cols-4 gap-2 min-[1180px]:grid-cols-2">
              {layouts.map(([k, v]) => (
                <button key={k} type="button" title={v} aria-pressed={f.layout === k} onClick={() => set({ layout: k })} className={tile}>
                  <LayoutPreview layout={k} />{LAYOUT_SHORT[k] ?? v}
                </button>
              ))}
            </div>

            <h2 className="mt-1 text-[13px] font-semibold text-dim">Text</h2>
            {!clip && (
              <p className="text-xs text-faint">
                {status?.ai.ready ? "Leave these empty and the AI writes them for you." : "Without an AI key these stay as you leave them. Add a key in Settings and the AI writes them for you."}
              </p>
            )}
            <label className={field}>Big text<input className={control} value={f.hook} onChange={(e) => set({ hook: e.target.value })} /></label>
            <Ideas label="Big text ideas" options={clip?.hooks} value={f.hook} pick={(hook) => set({ hook })} />
            <label className={field}>Title<input className={control} value={f.title} onChange={(e) => set({ title: e.target.value })} /></label>
            <Ideas label="Title ideas" options={clip?.titles} value={f.title} pick={(title) => set({ title })} />
            <label className={field}>Description<textarea rows={3} className={cn(control, "h-auto py-2")} value={f.description} onChange={(e) => set({ description: e.target.value })} /></label>
          </TabsContent>
          <TabsContent value="captions" className="pt-1.5">
            <CaptionsPanel
              words={capWords} span={span} cuts={cuts} per={(CAPTION_LOOK[f.style] ?? CAPTION_LOOK.bounce).per} exact={clip ? caps?.exact : undefined}
              on={f.captions} seek={seek} edits={edits}
            />
          </TabsContent>
        </Tabs>

        <div className="mt-1 flex flex-col gap-2 border-t border-line pt-3.5">
          {blocked && <p className="text-xs text-warn">{blocked}</p>}
          {!info.can_add && !clip && <p className="text-xs text-warn">New clips can't be made from this video.</p>}
          {clip ? (
            <>
              <Button type="button" variant="primary" disabled={busy || !!blocked || !lenOk} onClick={remake}>
                <ScissorsIcon />Save and re-make
              </Button>
              {info.can_add && <Button type="button" disabled={busy || !!blocked || !lenOk} onClick={addNew}><CopyPlusIcon />Save as new clip</Button>}
            </>
          ) : (
            <Button type="button" variant="primary" disabled={busy || !!blocked || !lenOk || !info.can_add} onClick={addNew}><ScissorsIcon />Make clip</Button>
          )}
        </div>
      </aside>
    </div>
  )
}

function Note({ children, bad, pulse }: { children: ReactNode; bad?: boolean; pulse?: boolean }) {
  return (
    <div role={bad ? "alert" : "status"} className={cn("flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-[13px]", bad ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn", pulse && "animate-pulse motion-reduce:animate-none")}>
      {bad && <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />}
      {children}
    </div>
  )
}
