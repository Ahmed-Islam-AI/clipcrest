import { useEffect, useRef, useSyncExternalStore } from "react"

// The animated ASCII gradient behind a hero (GA-01): /assets/gradient-ascii.js, loaded once and shared by Home, the
// landing page and Earn. `dark` gives Earn's dark hero its palette; without it, the light one of Home and the landing
// page. It draws still frames when the computer asks for reduced motion, pauses off screen and in hidden tabs, quietly
// draws nothing without WebGL2, and is stopped when the hero goes away (APP-ROUTE-08).

declare global {
  interface Window {
    GradientASCII?: (host: HTMLElement, options: Record<string, unknown>) => () => void
  }
}

let loading: Promise<void> | null = null
const load = () =>
  (loading ??= new Promise<void>((ok, fail) => {
    if (window.GradientASCII) return ok()
    const s = document.createElement("script")
    s.src = "/assets/gradient-ascii.js"
    s.onload = () => ok()
    s.onerror = () => {
      loading = null
      fail()
    }
    document.head.append(s)
  }))

const REDUCE = "(prefers-reduced-motion: reduce)"
const useReducedMotion = () =>
  useSyncExternalStore(
    (f) => {
      const m = matchMedia(REDUCE)
      m.addEventListener("change", f)
      return () => m.removeEventListener("change", f)
    },
    () => matchMedia(REDUCE).matches,
  )

// The colours are the names of theme tokens, read when the gradient starts.
const LIGHT = {
  colors: ["--brand", "--bg", "--brand-hi", "--brand-line", "--brand-soft"],
  lightMode: true, density: 0.8, glyphOpacity: 0.26, gradientOpacity: 0.32, glow: 0.06, grain: 0.06,
}
const DARK = {
  colors: ["--brand", "--frame", "--brand-deep", "--frame-2", "--brand"],
  lightMode: false, density: 0.7, glyphOpacity: 0.22, gradientOpacity: 0.28, glow: 0.05, grain: 0.05,
}

export function GradientAscii({ className, dark = false }: { className?: string; dark?: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const still = useReducedMotion() // restarted when the setting changes, since the script reads it when it starts
  useEffect(() => {
    let stop: (() => void) | undefined, gone = false
    load()
      .then(() => {
        if (gone || !host.current || !window.GradientASCII) return
        const css = getComputedStyle(document.documentElement)
        const { colors, ...look } = dark ? DARK : LIGHT
        stop = window.GradientASCII(host.current, {
          ...look,
          colors: colors.map((n) => css.getPropertyValue(n).trim()),
          shape: "horizon", cellSize: 16, mouseInteraction: false, clickEffect: "none",
        })
      })
      .catch(() => {}) // no gradient is fine
    return () => {
      gone = true
      try {
        stop?.()
      } catch {
        /* already gone */
      }
    }
  }, [still, dark])
  return <div ref={host} aria-hidden className={className} />
}
