import { useEffect, useRef, useState } from "react"

// The moving parts of the Earn page (EARN-MOT, EARN-HERO-01). With reduced motion: still pictures, numbers shown at
// once and content visible from the start (theme.css also switches every CSS animation off).

const REDUCE = "(prefers-reduced-motion: reduce)"
const reduced = () => matchMedia(REDUCE).matches

/** A number that counts up to `to` in 1.2 s, from wherever it was (EARN-MOT-02). At once with reduced motion (Q-45). */
export function useCountUp(to: number) {
  const [v, setV] = useState(0)
  const shown = useRef(0)
  useEffect(() => {
    const from = shown.current
    const put = (x: number) => setV((shown.current = x))
    if (reduced() || from === to) return put(to)
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 1200)
      put(from + (to - from) * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return v
}

/** A bar's width that grows from 0 a moment after it appears (EARN-MOT-03); the CSS transition does the moving. */
export function useGrow(to: number, delay = 150) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setW(to), delay)
    return () => clearTimeout(t)
  }, [to, delay])
  return w
}

/**
 * Blocks with data-reveal rise into view once their top is above 94% of the screen (EARN-MOT-01). Checked on scroll,
 * on resize and on a timer, so none can stay hidden. Runs again when `key` changes, for blocks drawn later.
 */
export function useReveal(key: unknown) {
  useEffect(() => {
    let waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in])")]
    const timer = setInterval(() => check(), 500)
    const stop = () => {
      clearInterval(timer)
      removeEventListener("scroll", check)
      removeEventListener("resize", check)
    }
    function check() {
      const h = innerHeight || document.documentElement.clientHeight
      waiting = waiting.filter((e) => {
        if (e.isConnected && e.getBoundingClientRect().top >= h * 0.94) return true
        e.dataset.in = ""
        return false
      })
      if (!waiting.length) stop()
    }
    addEventListener("scroll", check, { passive: true })
    addEventListener("resize", check)
    check()
    return stop
  }, [key])
}

/** Re-draws every minute, so "2h 10m left" keeps up (Q-46). */
export function useMinute() {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(t)
  }, [])
}
