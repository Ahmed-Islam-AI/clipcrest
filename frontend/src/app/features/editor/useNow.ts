import { useEffect, useState } from "react"

/** Where the player is, on the video's clock (its own time plus `from`). Redraws the parts that use it while it plays. */
export function useNow(vid: HTMLVideoElement | null, from: number) {
  const [t, setT] = useState(from)
  useEffect(() => {
    if (!vid) return
    let raf = 0
    const tick = () => {
      setT(from + vid.currentTime)
      raf = vid.paused ? 0 : requestAnimationFrame(tick)
    }
    const on = () => {
      cancelAnimationFrame(raf)
      tick()
    }
    const events = ["play", "pause", "seeked", "timeupdate", "loadedmetadata"]
    events.forEach((e) => vid.addEventListener(e, on))
    on()
    return () => {
      cancelAnimationFrame(raf)
      events.forEach((e) => vid.removeEventListener(e, on))
    }
  }, [vid, from])
  return t
}
