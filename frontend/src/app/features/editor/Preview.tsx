import { useEffect, useLayoutEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from "react"
import { cn } from "cn"
import { CAPTION_LOOK } from "../videos/looks"
import { canMove, captionAt, clamp, cutAt, joinedFrame, joinWords, keptLen, stamp, toJoined, xAt, type Cut, type Key, type Span, type Word } from "./time"
import { useNow } from "./useNow"

/** The player's time, as text. */
export function Clock({ vid, from, className }: { vid: HTMLVideoElement | null; from: number; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{stamp(useNow(vid, from))}</span>
}

/* ---------------------------------------------------------------- the 9:16 frame, as studio/render.py makes it */
const W = 1080, H = 1920

/** Split screen: one person's part of the picture, in fractions of it (studio/speakers.py). */
export type Box = { x: number; y: number; w: number; h: number }
/** Split screen, shot by shot (video clock): the two people in a two-person shot, null in a close-up. */
export type Shot = { t0: number; t1: number; boxes: Box[] | null }

/** Where the video, the heading and the captions go in the 1080x1920 frame (render.geometry and _hook_y). Split
    screen puts the heading near the top and the captions over the join of the two halves. */
function geometry(layout: string, sw: number, sh: number, face?: number[] | null) {
  const lay = sh >= sw && layout !== "crop" ? "crop" : layout
  const fg = lay === "blur" ? Math.min(H, Math.round((W * sh) / sw / 2) * 2) : lay === "zoom" ? 1000 : H
  const top = (H - fg) / 2, full = lay === "crop" || lay === "gameplay"
  const pip = lay === "gameplay" && face?.length === 4 && face[2] > 8 ? face : null
  return {
    lay, fg, pip,
    hook: pip ? 26 + Math.round((380 * pip[3]) / pip[2]) + 32 : lay === "split" ? 200 : full ? 300 : Math.max(230, top - 190),
    cap: lay === "split" ? 960 : full ? 1380 : Math.min(1640, top + fg + 180),
  }
}

function paint(ctx: CanvasRenderingContext2D, v: HTMLVideoElement, g: ReturnType<typeof geometry>, srcW: number, x: number, boxes?: Box[] | null) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height, k = cw / W, sw = v.videoWidth, sh = v.videoHeight
  ctx.clearRect(0, 0, cw, ch)
  if (!sw || v.readyState < 2) return
  // the source, scaled to cover a box of the frame's full width; of the width that sticks out, the share left of
  // the window is `at` (0.5: cut evenly on both sides)
  const cover = (dy: number, dh: number, at = 0.5) => {
    const s = Math.max(cw / sw, dh / sh), w = cw / s, h = dh / s
    ctx.drawImage(v, (sw - w) * at, (sh - h) / 2, w, h, 0, dy, cw, dh)
  }
  if (g.lay === "blur" || g.lay === "zoom") {
    ctx.filter = "blur(6px) brightness(0.86) saturate(1.15)" // the blurred fill behind the picture
    cover(0, ch)
    ctx.filter = "none"
    cover(((H - g.fg) / 2) * k, g.fg * k, x)
  } else if (g.lay === "split" && boxes?.length === 2) {
    // each person fills one half of the frame, the first on top
    boxes.forEach((b, i) => ctx.drawImage(v, b.x * sw, b.y * sh, b.w * sw, b.h * sh, 0, (i * ch) / 2, cw, ch / 2))
  } else cover(0, ch, x) // a close-up in split screen, or before the two people are found: as Fill screen
  if (g.pip) {
    const r = sw / (srcW || sw), [fx, fy, fw, fh] = g.pip.map((x) => x * r), pw = 380 * k
    ctx.drawImage(v, fx, fy, fw, fh, cw - pw - 26 * k, 26 * k, pw, (pw * fh) / fw)
  }
}

/** Moving the picture sideways: `begin` before a change, `set` as it goes, `end` when it is done (one undo step). */
export type Mover = { begin: () => void; set: (x: number) => void; end: () => void }

/**
 * A phone showing what the clip keeps: the picture in the chosen layout, the big text, and roughly the captions of
 * the words being said, on the finished clip's clock (cut parts left out, the person's caption changes applied).
 * Drawn from the player above, so it follows it. With `move`, the picture can be dragged sideways.
 */
export function Phone({ vid, from, src, layout, facecam, split, shots, hook, captions, style, words, span, cuts, frame, move, className }: {
  vid: HTMLVideoElement | null; from: number; src: { w: number; h: number }; layout: string; facecam?: number[] | null
  split?: Box[] | null; shots?: Shot[] | null
  hook: string; captions: boolean; style: string; words: (Word & { hide?: boolean })[]; span: Span; cuts: Cut[]; frame: Key[]
  move?: Mover; className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useNow(vid, from)
  const g = geometry(layout, src.w || 16, src.h || 9, facecam)
  const look = CAPTION_LOOK[style] ?? CAPTION_LOOK.bounce
  const joined = useMemo(() => joinWords(words, span, cuts), [words, span, cuts])
  const cap = captions ? captionAt(joined, { start: 0, end: keptLen(span, cuts) }, toJoined(now, span, cuts), look.per) : null
  const outside = !!vid && (now < span.start - 0.05 || now > span.end + 0.05)
  const cutOut = !!vid && !outside && !!cutAt(now, span, cuts)
  const movable = canMove(layout, src.w, src.h)
  // where the picture sits at video time t, as the render moves it (on the finished clip's clock)
  const xOf = (t: number) => (movable ? xAt(joinedFrame(frame, span, cuts), toJoined(t, span, cuts)) : 0.5)
  const xRef = useRef(xOf)
  // Split screen's two people at video time t: the shot's boxes when it is shot by shot, else the same two all along
  const boxesOf = (t: number) => (shots?.length ? (shots.find((s) => t >= s.t0 && t < s.t1) ?? null)?.boxes ?? null : (split ?? null))
  const boxesRef = useRef(boxesOf)
  const redraw = useRef(() => {})
  useLayoutEffect(() => {
    xRef.current = xOf
    boxesRef.current = boxesOf
  })
  const fkey = JSON.stringify([movable, frame, span, cuts, split, shots])
  useEffect(() => redraw.current(), [fkey])

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d")
    if (!vid || !ctx) return
    const geo = geometry(layout, src.w || vid.videoWidth || 16, src.h || vid.videoHeight || 9, facecam)
    let raf = 0
    const draw = () => {
      const t = from + vid.currentTime
      paint(ctx, vid, geo, src.w, xRef.current(t), boxesRef.current(t))
      raf = vid.paused ? 0 : requestAnimationFrame(draw)
    }
    const on = () => {
      cancelAnimationFrame(raf)
      draw()
    }
    redraw.current = on
    const events = ["play", "seeked", "loadeddata", "pause"]
    events.forEach((e) => vid.addEventListener(e, on))
    on()
    return () => {
      cancelAnimationFrame(raf)
      redraw.current = () => {}
      events.forEach((e) => vid.removeEventListener(e, on))
    }
  }, [vid, from, layout, facecam, src.w, src.h])

  // dragging the picture; `px` is how far (in px of this phone) it can travel from one edge to the other
  const drag = useRef<{ x0: number; px: number; x: number } | null>(null)
  const x = xOf(now)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!move || !vid?.videoWidth) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.focus()
    const el = e.currentTarget, wc = el.clientWidth, hc = (el.clientHeight * g.fg) / H
    const scale = Math.max(wc / vid.videoWidth, hc / vid.videoHeight)
    drag.current = { x0: e.clientX, px: Math.max(1, vid.videoWidth * scale - wc), x }
    move.begin()
  }
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    // the picture follows the finger: dragging it right shows more of its left side
    if (d && move) move.set(clamp(d.x - (e.clientX - d.x0) / d.px, 0, 1))
  }
  const up = () => {
    if (!drag.current) return
    drag.current = null
    move?.end()
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = ({ ArrowLeft: x - (e.shiftKey ? 0.1 : 0.02), ArrowRight: x + (e.shiftKey ? 0.1 : 0.02), Home: 0, End: 1 } as Record<string, number>)[e.key]
    if (to === undefined || !move) return
    e.preventDefault()
    move.begin()
    move.set(clamp(to, 0, 1))
    move.end()
  }
  const pctX = Math.round(x * 100)

  const pct = (y: number) => (y / H) * 100 + "%"
  return (
    <figure aria-label="How the clip looks on a phone" className={cn("@container relative aspect-[9/16] overflow-hidden rounded-xl border-4 border-frame-3 bg-frame", className)}>
      <canvas ref={canvas} width={360} height={640} className="absolute inset-0 size-full" />
      {move && movable && (
        <div
          role="slider"
          tabIndex={0}
          data-keys="own"
          aria-label="Picture position"
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pctX}
          aria-valuetext={pctX <= 1 ? "Left edge" : pctX >= 99 ? "Right edge" : pctX === 50 ? "Middle" : `${pctX}% from the left`}
          title="Drag the picture sideways to choose what the phone shows at this moment (the arrow keys work too)"
          onPointerDown={down}
          onPointerMove={follow}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
          className="absolute inset-0 cursor-grab touch-none outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring active:cursor-grabbing"
        />
      )}
      {/* The clip's own look (studio/render.py HOOK): dark text in a white box, not the app palette */}
      {hook.trim() && (
        <span className="pointer-events-none absolute left-1/2 max-w-[83%] -translate-x-1/2 -translate-y-1/2 rounded-[2.4cqw] bg-white px-[3.3cqw] py-[1.6cqw] text-center font-poppins text-[8.9cqw] leading-[1.15] font-extrabold break-words text-black" style={{ top: pct(g.hook) }}>
          {hook}
        </span>
      )}
      {cap && !cutOut && (
        <p
          className={cn("pointer-events-none absolute inset-x-[5.5%] -translate-y-1/2 text-center leading-[1.1] break-words text-white [paint-order:stroke_fill]", look.font)}
          style={{ top: pct(g.cap), fontSize: look.size / 10.8 + "cqw", WebkitTextStroke: `${(look.outline * 2) / 10.8}cqw #000` }}
        >
          {cap.words.map((w, i) => (
            <span key={w.s} style={i === cap.on ? { color: look.hl } : w.hl ? { color: look.strong } : undefined}>{(look.upper ? w.w.toUpperCase() : w.w) + " "}</span>
          ))}
        </p>
      )}
      {(outside || cutOut) && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-frame/80 py-1 text-center text-[11px] font-medium text-frame-text">
          {outside ? "Not in the clip" : "Cut out of the clip"}
        </span>
      )}
    </figure>
  )
}
