// The guided tour (APP-TOUR). The shell mounts this once; tour.open() (account menu, "Take the tour") shows it, and it
// starts by itself once for a new user (status.tour). Closing it in any way saves that it was seen.
//
// It is a modal dialog the size of the screen: a dimmed layer with a rounded hole over what the step is about, a
// green ring around the hole, and the card beside it. The hole eases towards its target every frame, so it follows
// resizing and the phone drawer sliding in.
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react"
import { useNavigate } from "react-router"
import { Dialog as DialogPrimitive } from "radix-ui"
import { cn } from "cn"
import {
  ArrowLeftIcon, ArrowRightIcon, BellIcon, ChartColumnIcon, CirclePlusIcon, ClockIcon, DownloadIcon, FilmIcon, Link2Icon,
  PlayIcon, PlugIcon, RadioIcon, ScissorsIcon, SendIcon, SettingsIcon, SlidersHorizontalIcon, UploadIcon, XIcon, ZapIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { send } from "../../api"
import { drawer, tour } from "../../flags"
import { paths } from "../../paths"
import { patchStatus, useStatus } from "../../sync"

type Chip = [icon: ComponentType<{ className?: string }>, label: string, on?: 1]
type Step = { t: string; x: string; sel?: string; side?: 1; dock?: "top" | "bottom"; chips: Chip[] }

// sel: what the step points at (the first visible match). side: it is in the sidebar, so on phones the drawer opens
// for it. dock: where the card sits on narrow screens, away from the target.
const STEPS: Step[] = [
  { t: "Welcome to ClipCrest", x: "Long videos and live streams go in, captioned vertical clips come out. Here is a quick look around.",
    chips: [[Link2Icon, "Paste a link"], [ScissorsIcon, "Get clips", 1], [RadioIcon, "Live streams"], [SendIcon, "Post them"]] },
  { t: "Start with any video", x: "Paste a YouTube, Twitch or Kick link here, or upload a file. ClipCrest finds the best moments and makes each one a short with captions.",
    sel: "#addform", dock: "bottom", chips: [[Link2Icon, "YouTube"], [Link2Icon, "Twitch"], [Link2Icon, "Kick"], [UploadIcon, "Upload", 1]] },
  { t: "Your day at a glance", x: "Home shows what is recording, how many clips were made and posted today, and what is waiting to go out.",
    sel: '[data-tour="tiles"]', dock: "bottom", chips: [[RadioIcon, "Recording"], [ScissorsIcon, "Clips today", 1], [SendIcon, "Posted"], [ClockIcon, "Waiting"]] },
  { t: "Every video in one place", x: "All videos lists everything you have processed. Open a video to see its clips, trim them, change the captions or download them.",
    sel: '[data-tour="videos"]', side: 1, dock: "bottom", chips: [[FilmIcon, "All videos", 1], [PlayIcon, "Preview"], [SlidersHorizontalIcon, "Edit"], [DownloadIcon, "Download"]] },
  { t: "Add the creators you clip", x: "Give each creator a workspace with their channels. ClipCrest can record them when they go live and clip the highlights as they happen.",
    sel: '[data-tour="new-creator"]', side: 1, dock: "bottom", chips: [[CirclePlusIcon, "New creator", 1], [RadioIcon, "Record live"], [ZapIcon, "Clip highlights"]] },
  { t: "The AI picks the moments", x: "This shows which AI this server uses and how much it has worked today. Open it to see what the AI was used for.",
    sel: '[data-tour="ai"]', side: 1, dock: "top", chips: [[ZapIcon, "AI", 1], [ChartColumnIcon, "See usage"]] },
  { t: "Your account and alerts", x: "The bell tells you when clips are ready or a recording ends. Your name opens Settings, where you connect the accounts you post to.",
    sel: '[data-tour="me"]', side: 1, dock: "top", chips: [[BellIcon, "Notifications", 1], [SettingsIcon, "Settings"], [PlugIcon, "Connect accounts"]] },
  { t: "You're ready to clip", x: "Everything you make here is private to your account. Paste your first link and press Make clips.",
    chips: [[Link2Icon, "Paste a link"], [ScissorsIcon, "Make clips", 1]] },
]

const PHONE = "(max-width: 899.98px)" // the shell's drawer width
const onHome = () => /^\/app\/?$/.test(location.pathname)

/** The first element matching `sel` that is on screen (the sidebar exists twice: the rail and the phone drawer). */
function find(sel?: string) {
  if (!sel) return null
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect()
    if (r.width > 1 && r.height > 1) return { el, r }
  }
  return null
}

let autoStarted = false // once per page load

export default function Tour() {
  const open = tour.useOpen()
  const due = !!useStatus()?.tour
  // APP-TOUR-01: the first time someone opens the app, half a second after load, unless a dialog is already open.
  useEffect(() => {
    // Not over the clip editor: the tour starts on Home, and leaving the editor would lose the person's edits.
    // It starts by itself on their next visit to any other page.
    if (!due || autoStarted || /^\/app\/editor(\/|$)/.test(location.pathname)) return
    autoStarted = true
    setTimeout(() => {
      if (!tour.get() && !document.querySelector('[role="dialog"], [role="alertdialog"]')) tour.open()
    }, 500)
  }, [due])
  return open ? <TourCard /> : null
}

function TourCard() {
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const at = useRef(0)
  const closed = useRef(false)
  const dim = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  // The phone drawer is a modal layer of its own, and it appears a frame after it is asked for. Drawing the tour
  // again a frame after the drawer opens or closes keeps the tour on top: the card still gets the clicks, the keys
  // and the focus, and screen readers still see it.
  const drawerOpen = drawer.useOpen()
  const seen = useRef(drawerOpen)
  const [layer, setLayer] = useState(0)
  useEffect(() => {
    if (seen.current === drawerOpen) return
    seen.current = drawerOpen
    const raf = requestAnimationFrame(() => setLayer((n) => n + 1))
    return () => cancelAnimationFrame(raf)
  }, [drawerOpen])
  const s = STEPS[i]
  const last = i === STEPS.length - 1

  // It starts on Home (APP-TOUR-03).
  useEffect(() => {
    if (!onHome()) navigate(paths.home)
  }, [navigate])

  // Every frame: ease the hole and the ring towards the target, then place the card (APP-TOUR-05).
  useLayoutEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    const cur = { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 }
    let snap = true
    let raf = 0
    const tick = () => {
      const W = innerWidth, H = innerHeight, st = STEPS[at.current], r = find(st.sel)?.r, pad = 6
      let want = { x: W / 2, y: H / 2, w: 0, h: 0 }
      if (r) {
        const x0 = Math.max(4, r.left - pad), y0 = Math.max(4, r.top - pad)
        want = { x: x0, y: y0, w: Math.max(0, Math.min(W - 4, r.right + pad) - x0), h: Math.max(0, Math.min(H - 4, r.bottom + pad) - y0) }
      }
      const k = snap || still ? 1 : 0.16
      for (const p of ["x", "y", "w", "h"] as const) {
        cur[p] += (want[p] - cur[p]) * k
        if (Math.abs(want[p] - cur[p]) < 0.3) cur[p] = want[p]
      }
      const { x, y, w, h } = cur, rad = Math.min(14, w / 2, h / 2)
      const hole = w > 1 && h > 1
        ? `M${x + rad} ${y}H${x + w - rad}A${rad} ${rad} 0 0 1 ${x + w} ${y + rad}V${y + h - rad}A${rad} ${rad} 0 0 1 ${x + w - rad} ${y + h}H${x + rad}A${rad} ${rad} 0 0 1 ${x} ${y + h - rad}V${y + rad}A${rad} ${rad} 0 0 1 ${x + rad} ${y}Z`
        : ""
      if (dim.current) dim.current.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z ${hole}")`
      if (ring.current) {
        Object.assign(ring.current.style, { transform: `translate3d(${x - 2}px,${y - 2}px,0)`, width: w + 4 + "px", height: h + 4 + "px" })
        ring.current.dataset.on = String(!!r && w > 8)
      }
      place(card.current, r, W, H, st)
      snap = false
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  // Each step: the drawer in or out (phones), scroll the target into view only as far as needed, focus Next.
  useLayoutEffect(() => {
    at.current = i
    const st = STEPS[i]
    drawer.set(!!st.side && matchMedia(PHONE).matches)
    next.current?.focus({ preventScroll: true })
    const raf = requestAnimationFrame(() => {
      const t = find(st.sel), main = document.getElementById("main")
      if (!t) return
      if (main?.contains(t.el)) {
        const phone = innerWidth < 700, room = (card.current?.offsetHeight ?? 0) + 26 // on phones the docked card takes its end of the screen
        const top = Math.max(main.getBoundingClientRect().top + (main.querySelector("header")?.offsetHeight ?? 0) + 14, phone && st.dock === "top" ? room : 0)
        const bottom = innerHeight - (phone && st.dock !== "top" ? room : 14)
        const by = t.r.top < top ? t.r.top - top : t.r.bottom > bottom ? Math.min(t.r.bottom - bottom, t.r.top - top) : 0
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches
        if (Math.abs(by) > 1) main.scrollBy({ top: by, behavior: still ? "auto" : "smooth" })
      } else t.el.scrollIntoView({ block: "nearest" })
    })
    return () => cancelAnimationFrame(raf)
  }, [i])

  // Closing in any way saves that the tour was seen, once, and puts the cursor in the link box (APP-TOUR-07).
  const close = () => {
    if (closed.current) return
    closed.current = true
    drawer.close()
    tour.close()
    patchStatus({ tour: false })
    send("/api/settings", { tour_done: true }, "PUT").catch(() => {})
    if (onHome()) setTimeout(() => document.querySelector<HTMLInputElement>("#url, #addform input:not([type=file]):not([type=hidden])")?.focus({ preventScroll: true }))
  }
  const move = (by: number) => {
    const n = i + by
    if (n < 0) return
    if (n >= STEPS.length) return close()
    setI(n)
  }

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          key={layer}
          className="fixed inset-0 z-[200] outline-none"
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            next.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
            e.preventDefault()
            move(e.key === "ArrowRight" ? 1 : -1)
          }}
        >
          <div ref={dim} className={cn("absolute inset-0 bg-frame/65", !layer && "animate-in duration-300 fade-in-0")} />
          <div ref={ring} className="pointer-events-none absolute top-0 left-0 rounded-[14px] border-2 border-brand opacity-0 transition-opacity duration-250 data-[on=true]:opacity-100" />
          <section
            ref={card}
            className={cn(
              "absolute top-0 left-0 w-[400px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl bg-background will-change-transform data-[placed=1]:transition-transform data-[placed=1]:duration-500 data-[placed=1]:ease-[cubic-bezier(.22,.8,.24,1)]",
              !layer && "animate-in duration-300 fade-in-0",
            )}
          >
            <div className="mx-2 mt-2 grid h-[132px] place-items-center overflow-hidden rounded-lg bg-brand-soft max-[700px]:h-[92px] [@media(max-height:700px)]:hidden">
              <div key={i} className="flex animate-in flex-wrap justify-center gap-2 px-[46px] duration-450 fade-in-0 slide-in-from-bottom-1.5 max-[700px]:gap-1.5 max-[700px]:px-[42px]">
                {s.chips.map(([Icon, label, on]) => (
                  <span
                    key={label}
                    className={cn(
                      "inline-flex h-[34px] items-center gap-[7px] rounded-[10px] px-[13px] text-[13px] font-semibold whitespace-nowrap text-brand-ink max-[700px]:h-[30px] max-[700px]:px-2.5 max-[700px]:text-xs",
                      on ? "bg-brand" : "bg-background",
                    )}
                  >
                    <Icon className={cn("size-4", on ? "text-brand-ink" : "text-brand-deep")} />
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close the tour"
              className="absolute top-4 right-4 grid size-8 cursor-pointer place-items-center rounded-full bg-background text-brand-ink transition-colors outline-none hover:bg-brand-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(max-height:700px)]:bg-muted"
            >
              <XIcon className="size-3.5" />
            </button>
            <div className="px-[22px] pt-[18px] pb-0.5 max-[700px]:px-[18px] max-[700px]:pt-3.5 [@media(max-height:700px)]:pt-5">
              <DialogPrimitive.Title key={`t${i}`} className="animate-in text-[19px] font-semibold tracking-[-0.01em] text-brand-ink duration-450 fade-in-0 slide-in-from-bottom-1.5 max-[700px]:text-[17px] [@media(max-height:700px)]:pr-11">
                {s.t}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description key={`x${i}`} className="mt-1.5 min-h-[63px] animate-in text-sm text-dim delay-50 duration-450 fade-in-0 slide-in-from-bottom-1.5 max-[700px]:min-h-0">
                {s.x}
              </DialogPrimitive.Description>
            </div>
            <div className="flex items-center gap-2.5 px-[22px] pt-3.5 pb-5 max-[700px]:px-[18px] max-[700px]:pt-3 max-[700px]:pb-4">
              <span
                role="progressbar"
                aria-label="Tour progress"
                aria-valuemin={1}
                aria-valuemax={STEPS.length}
                aria-valuenow={i + 1}
                className="h-1 w-16 shrink-0 overflow-hidden rounded-full bg-line-2"
              >
                <i className="block h-full rounded-full bg-brand-ink transition-[width] duration-500" style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
              </span>
              <span className="text-[13px] whitespace-nowrap text-dim tabular-nums">{i + 1} of {STEPS.length}</span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => move(-1)}
                disabled={i === 0}
                aria-label="Back"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-muted text-brand-ink transition-colors outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-0"
              >
                <ArrowLeftIcon className="size-4" />
              </button>
              <Button ref={next} variant="primary" className="h-10 px-4" onClick={() => move(1)}>
                {last ? "Start clipping" : <>Next<ArrowRightIcon /></>}
              </Button>
            </div>
          </section>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** Beside the target, else under or over it, else at the end that covers least of it; in the middle with no target; docked on narrow screens. */
function place(card: HTMLElement | null, r: DOMRect | undefined, W: number, H: number, st: Step) {
  if (!card) return
  const cw = card.offsetWidth, ch = card.offsetHeight, m = 12, gap = 18
  const fit = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  let x = (W - cw) / 2, y = (H - ch) / 2
  if (r && W < 700) y = st.dock === "top" ? m : H - ch - m
  else if (r) {
    const midY = fit(r.top + r.height / 2 - ch / 2, m, H - ch - m), midX = fit(r.left + r.width / 2 - cw / 2, m, W - cw - m)
    if (r.right + gap + cw <= W - m) [x, y] = [r.right + gap, midY]
    else if (r.left - gap - cw >= m) [x, y] = [r.left - gap - cw, midY]
    else if (r.bottom + gap + ch <= H - m) [x, y] = [midX, r.bottom + gap]
    else if (r.top - gap - ch >= m) [x, y] = [midX, r.top - gap - ch]
    else [x, y] = [midX, r.top + r.height / 2 < H / 2 ? H - ch - m : m]
  }
  const pos = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`
  if (card.style.transform !== pos) card.style.transform = pos
  // the first placement appears in place; later ones glide (the transition switches on a frame later)
  card.dataset.placed = card.dataset.placed ? "1" : "0"
}
