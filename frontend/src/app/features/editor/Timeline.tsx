import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react"
import { cn } from "cn"
import { ChevronsLeftRightIcon, FocusIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react"
import { IconButton } from "../videos/ClipCard"
import { fmt } from "../videos/model"
import { clamp, snap, stamp, tickStep, type Edge, type Key, type Limits, type Piece, type Span, type Word } from "./time"
import { useNow } from "./useNow"

export type Peaks = { from: number; step: number; peaks: number[] }
/** GET /api/jobs/{jid}/filmstrip: small pictures of the video, one every `step` s, `cols` to a row of one image. */
export type Strip = { making: boolean; url: string | null; from: number; step: number; count: number; cols: number; tile_w: number; tile_h: number }

const HATCH = "bg-[repeating-linear-gradient(135deg,var(--line)_0_6px,transparent_6px_12px)]"
const CUT_HATCH = "bg-[repeating-linear-gradient(135deg,var(--bad-soft)_0_6px,transparent_6px_12px)]"
const STRIP_H = 36 // how tall the pictures are drawn, in px

/**
 * The video's clock as a strip that can be zoomed and scrolled: time marks, small pictures, the loudness, the clip
 * with a handle at each end (in pieces when it is split, cut-out pieces crossed out), the picture positions, the
 * playhead, and the words underneath. The strip scrolls by itself (a finger, a trackpad, the scroll bar); Ctrl +
 * scroll (or a trackpad pinch) and the buttons zoom.
 */
export function Timeline(p: {
  dur: number; span: Span; L: Limits; active: Edge; words: Word[]; gaps: [number, number][]; peaks?: Peaks
  media: { from: number; to: number } | null; canFetch: boolean; vid: HTMLVideoElement | null
  setActive: (e: Edge) => void; onGrab: () => void; onMove: (e: Edge, t: number) => void; onDrop: () => void
  onWord: (w: Word) => void; seek: (t: number) => void; onView: (center: number) => void
  pieces: Piece[]; selPiece: Piece | null; onPiece: (piece: Piece, t: number) => void
  keys: Key[]; selKey: number | null; onKey: (k: Key) => void; strip?: Strip
}) {
  const { dur, span, L, media } = p
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const wave = useRef<HTMLCanvasElement>(null)
  const [vw, setVw] = useState(0) // how wide the visible strip is, in px
  const [sl, setSl] = useState(0) // how far it is scrolled, in px
  const [raw, setRaw] = useState(0) // the zoom asked for; 0 until the strip is measured
  const keep = useRef<{ t: number; x: number } | null>(null) // after a zoom, this time goes back under this x
  // the zoom limits for a strip `w` px wide: the whole video at most, and at most ~10 million px (what browsers draw)
  const limits = (w: number) => [w / Math.max(1, dur), Math.max(w / Math.max(1, dur), Math.min(200, 1e7 / Math.max(1, dur)))]
  const [minP, maxP] = limits(vw)
  const pps = raw ? clamp(raw, minP, maxP) : 0 // pixels per second

  const show = (a: number, b: number, w = vw) => {
    const [lo, hi] = limits(w), next = clamp(w / Math.max(0.5, b - a), lo, hi)
    keep.current = { t: a, x: 0 }
    if (next === pps) apply(next)
    else setRaw(next)
  }
  const apply = (z: number) => {
    const el = box.current, k = keep.current
    if (!el || !k || !z) return
    el.scrollLeft = k.t * z - k.x
    keep.current = null
    setSl(el.scrollLeft)
  }
  const fitClip = (w = vw) => {
    const pad = Math.max(4, (span.end - span.start) * 0.4)
    show(Math.max(0, span.start - pad), Math.min(dur, span.end + pad), w)
  }
  const fitRef = useRef(fitClip)
  useLayoutEffect(() => {
    fitRef.current = fitClip
  })
  // measured: the first time, show the clip with some room either side
  useLayoutEffect(() => {
    const el = box.current!
    let first = true
    const ro = new ResizeObserver(() => {
      setVw(el.clientWidth)
      if (first && el.clientWidth) {
        first = false
        fitRef.current(el.clientWidth)
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => apply(pps), [pps])
  const center = pps ? (sl + vw / 2) / pps : 0, onView = p.onView
  useEffect(() => {
    if (center) onView(center)
  }, [center, onView])

  const zoom = (f: number, x = vw / 2) => {
    keep.current = { t: (sl + x) / pps, x }
    setRaw(clamp(pps * f, minP, maxP))
  }
  const zoomRef = useRef(zoom)
  useLayoutEffect(() => {
    zoomRef.current = zoom
  })
  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoomRef.current(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - el.getBoundingClientRect().left)
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [])

  // the loudness, drawn for the visible part only: the tallest 0.1 s in each pixel
  useEffect(() => {
    const c = wave.current, ctx = c?.getContext("2d")
    if (!c || !ctx || !vw) return
    const dpr = devicePixelRatio || 1, h = c.clientHeight
    c.width = vw * dpr
    c.height = h * dpr
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, vw, h)
    if (!p.peaks?.peaks.length || !pps) return
    const { from, step, peaks } = p.peaks
    ctx.fillStyle = getComputedStyle(c).color
    for (let x = 0; x < vw; x++) {
      const i0 = Math.floor(((sl + x) / pps - from) / step), i1 = Math.max(i0 + 1, Math.floor(((sl + x + 1) / pps - from) / step))
      let v = 0
      for (let i = Math.max(0, i0); i < Math.min(peaks.length, i1); i++) v = Math.max(v, peaks[i])
      if (v > 0) ctx.fillRect(x, (h * (1 - v)) / 2, 1, Math.max(1, h * v))
    }
  }, [p.peaks, sl, vw, pps])

  const timeAt = (clientX: number) => clamp((clientX - inner.current!.getBoundingClientRect().left) / (pps || 1), 0, dur)
  const a = sl / (pps || 1), b = (sl + vw) / (pps || 1) // the visible part, in seconds
  const step = tickStep(pps || 1)
  const ticks: number[] = []
  if (pps) for (let t = Math.floor(a / step) * step; t <= b && ticks.length < 200; t += step) ticks.push(t)

  // the parts of the video that are not here: downloadable later, or not saved at all (a recording)
  const missing: [number, number][] = media ? [[0, media.from], [media.to, dur]] : [[0, dur]]
  const region = ([s, e]: [number, number], label: string, key: string) => {
    if (e - s < 0.05) return null
    const l = s * pps, w = (e - s) * pps, vl = Math.max(l, sl), vr = Math.min(l + w, sl + vw)
    return (
      <div key={key} className={cn("pointer-events-none absolute top-5 bottom-0", HATCH)} style={{ left: l, width: w }}>
        {vr - vl > 130 && <span className="absolute top-1 text-[11px] font-medium whitespace-nowrap text-dim" style={{ left: vl - l + 6 }}>{label}</span>}
      </div>
    )
  }

  const handle = (edge: Edge) => {
    const t = span[edge]
    const drag = {
      onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.focus()
        p.setActive(edge)
        p.onGrab()
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) p.onMove(edge, snap(timeAt(e.clientX), p.words, edge, 10 / pps))
      },
      onPointerUp: () => p.onDrop(),
      onPointerCancel: () => p.onDrop(),
    }
    return (
      <div
        key={edge}
        role="slider"
        tabIndex={0}
        aria-label={edge === "start" ? "Clip start" : "Clip end"}
        aria-orientation="horizontal"
        aria-valuemin={edge === "start" ? L.lo : span.start + L.min}
        aria-valuemax={edge === "start" ? span.end - L.min : L.hi}
        aria-valuenow={t}
        aria-valuetext={stamp(t)}
        title={(edge === "start" ? "Clip start" : "Clip end") + ": drag it, or use the arrow keys"}
        onFocus={() => p.setActive(edge)}
        onClick={(e) => e.stopPropagation()}
        {...drag}
        className="group/h absolute top-0 bottom-0 z-20 flex w-7 -translate-x-1/2 cursor-ew-resize touch-none justify-center outline-none pointer-coarse:w-12"
        style={{ left: t * pps }}
      >
        <span className={cn("h-full rounded-full transition-colors", p.active === edge ? "w-1 bg-brand-deep" : "w-0.5 bg-brand-press group-hover/h:bg-brand-deep")} />
        <span
          aria-hidden
          className={cn(
            "absolute top-7 grid h-9 w-4 place-items-center rounded-md border-2 border-brand-deep transition-colors group-focus-visible/h:outline-2 group-focus-visible/h:outline-offset-2 group-focus-visible/h:outline-ring pointer-coarse:h-12 pointer-coarse:w-6",
            p.active === edge ? "bg-brand-deep" : "bg-brand group-hover/h:bg-brand-hi",
          )}
        >
          <span className={cn("h-4 w-0.5 rounded-full", p.active === edge ? "bg-brand" : "bg-brand-deep")} />
        </span>
      </div>
    )
  }

  // the small pictures: one per picture width across the visible part, each the frame nearest its left edge
  const st = p.strip?.url && p.strip.count ? p.strip : null
  const tiles: { x: number; i: number }[] = []
  if (st && pps) {
    const tw = (st.tile_w * STRIP_H) / st.tile_h
    for (let x = Math.floor(sl / tw) * tw; x < sl + vw && tiles.length < 400; x += tw) {
      const i = Math.floor((x / pps - st.from) / st.step)
      if (i >= 0 && i < st.count) tiles.push({ x, i })
    }
  }
  const sameP = (q: Piece | null, r: Piece) => !!q && q.a === r.a && q.b === r.b

  const shown = pps >= 12 ? p.words.filter((w) => w.e >= a - 1 && w.s <= b + 1) : []
  const btn = "[&_svg]:size-4"
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <span className="text-xs font-semibold text-dim">Timeline</span>
        <span className="ml-auto" />
        <IconButton label="Zoom out" className={btn} disabled={pps <= minP + 1e-9} onClick={() => zoom(0.5)}><ZoomOutIcon /></IconButton>
        <IconButton label="Zoom in" className={btn} disabled={pps >= maxP - 1e-9} onClick={() => zoom(2)}><ZoomInIcon /></IconButton>
        <IconButton label="Show the clip" className={btn} onClick={() => fitClip()}><FocusIcon /></IconButton>
        <IconButton label="Show the whole video" className={btn} onClick={() => show(0, dur)}><ChevronsLeftRightIcon /></IconButton>
      </div>
      <div ref={box} onScroll={(e) => setSl(e.currentTarget.scrollLeft)} className="relative overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-lg border border-line bg-muted">
        <div ref={inner} onClick={(e) => p.seek(timeAt(e.clientX))} className="relative h-[148px] cursor-pointer" style={{ width: Math.max(vw, dur * pps) }}>
          {ticks.map((t) => (
            <span key={t} className="pointer-events-none absolute top-0 h-full border-l border-line pl-1 text-[10px] leading-5 text-faint tabular-nums" style={{ left: t * pps }}>
              {step < 1 ? stamp(t) : fmt(t)}
            </span>
          ))}
          {st && (
            <div role="img" aria-label="Pictures from the video" className="pointer-events-none absolute top-[22px] overflow-hidden" style={{ left: sl, width: vw, height: STRIP_H }}>
              {tiles.map(({ x, i }) => {
                const tw = (st.tile_w * STRIP_H) / st.tile_h
                return (
                  <span
                    key={x}
                    className="absolute top-0 bg-no-repeat"
                    style={{
                      left: x - sl, width: tw, height: STRIP_H, backgroundImage: `url(${JSON.stringify(st.url)})`,
                      backgroundSize: `${st.cols * tw}px ${Math.ceil(st.count / st.cols) * STRIP_H}px`,
                      backgroundPosition: `${-(i % st.cols) * tw}px ${-Math.floor(i / st.cols) * STRIP_H}px`,
                    }}
                  />
                )
              })}
            </div>
          )}
          <canvas ref={wave} aria-hidden className="pointer-events-none absolute top-[60px] h-11 text-faint" style={{ left: sl, width: vw }} />
          {p.canFetch
            ? missing.map((r, i) => region(r, "Not downloaded yet", "m" + i))
            : media && missing.map((r, i) => region(r, "Not in the saved part", "m" + i))}
          <div className="pointer-events-none absolute top-5 bottom-0 border-y-2 border-brand bg-brand/15" style={{ left: span.start * pps, width: (span.end - span.start) * pps }} />
          {pps > 0 && p.pieces.length > 1 && p.pieces.map((q, i) => (
            <button
              key={q.a}
              type="button"
              aria-pressed={sameP(p.selPiece, q)}
              aria-label={`Part ${i + 1}: ${stamp(q.a)} to ${stamp(q.b)}${q.removed ? ", cut out" : ""}`}
              title={q.removed ? "Cut out of the clip. Choose it to put it back." : "Choose this part, then remove it with Delete or the button."}
              onClick={(e) => {
                e.stopPropagation()
                p.onPiece(q, e.detail ? timeAt(e.clientX) : q.a) // chosen with the keyboard: go to its start
              }}
              className={cn(
                "absolute top-[22px] h-[82px] cursor-pointer overflow-hidden transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                i > 0 && "border-l border-brand-deep",
                q.removed ? cn("bg-bad-soft/70 hover:bg-bad-soft", CUT_HATCH) : "hover:bg-brand/15",
                sameP(p.selPiece, q) && "outline-2 -outline-offset-2 outline-brand-deep",
              )}
              style={{ left: q.a * pps, width: (q.b - q.a) * pps }}
            >
              {q.removed && <span aria-hidden className="absolute inset-x-0 top-1/2 border-t-2 border-bad" />}
              {q.removed && (q.b - q.a) * pps > 60 && <span className="absolute top-1 left-1.5 rounded bg-background px-1 text-[11px] font-semibold text-bad">Cut out</span>}
            </button>
          ))}
          {pps > 0 && p.keys.map((k) => (
            <button
              key={k.t}
              type="button"
              aria-pressed={p.selKey === k.t}
              aria-label={`Picture position at ${stamp(k.t)}`}
              title={`Picture position at ${stamp(k.t)}. Choose it to remove it.`}
              onClick={(e) => {
                e.stopPropagation()
                p.onKey(k)
              }}
              className="group/k absolute top-[84px] z-[25] grid size-6 -translate-x-1/2 cursor-pointer place-items-center outline-none pointer-coarse:top-[78px] pointer-coarse:size-9"
              style={{ left: k.t * pps }}
            >
              <span
                aria-hidden
                className={cn(
                  "size-3 rotate-45 rounded-[3px] border-2 border-brand-deep transition-colors group-focus-visible/k:outline-2 group-focus-visible/k:outline-offset-2 group-focus-visible/k:outline-ring",
                  p.selKey === k.t ? "bg-brand-deep" : "bg-background group-hover/k:bg-brand",
                )}
              />
            </button>
          ))}
          {pps < 12 ? (
            <span className="pointer-events-none absolute top-[118px] text-xs text-faint" style={{ left: sl + 8 }}>Zoom in to see the words</span>
          ) : (
            p.gaps.filter(([s, e]) => e >= a && s <= b).map(([s, e]) => (
              <span
                key={"g" + s}
                title="Not transcribed yet. Captions are made when you save."
                className={cn("absolute top-[112px] flex h-8 items-center overflow-hidden rounded px-1.5 text-[11px] whitespace-nowrap text-faint", HATCH)}
                style={{ left: s * pps, width: (e - s) * pps }}
              >
                Not transcribed yet, captions are made when you save
              </span>
            ))
          )}
          {shown.map((w, i) => {
            const next = shown[i + 1]?.s ?? Infinity // a word's box never runs into the next word's
            const inside = w.s < span.end && w.e > span.start
            return (
              <button
                key={w.s + w.w}
                type="button"
                tabIndex={-1}
                title={`${w.w} (${stamp(w.s)}). Moves the nearer end of the clip here.`}
                onClick={(e) => {
                  e.stopPropagation()
                  p.onWord(w)
                }}
                className={cn(
                  "absolute top-[112px] h-8 cursor-pointer truncate rounded px-1 text-xs font-medium transition-colors outline-none",
                  inside ? "bg-brand-soft text-brand-deep hover:bg-brand-line" : "bg-background text-dim hover:bg-line hover:text-foreground",
                )}
                style={{ left: w.s * pps, width: Math.max(4, Math.min(Math.max(14, (w.e - w.s) * pps), (next - w.s) * pps) - 2) }}
              >
                {w.w}
              </button>
            )
          })}
          {p.vid && media && <Playhead vid={p.vid} from={media.from} pps={pps} />}
          {pps > 0 && handle("start")}
          {pps > 0 && handle("end")}
        </div>
      </div>
    </div>
  )
}

function Playhead({ vid, from, pps }: { vid: HTMLVideoElement; from: number; pps: number }) {
  const now = useNow(vid, from)
  return <span aria-hidden className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: now * pps }} />
}
