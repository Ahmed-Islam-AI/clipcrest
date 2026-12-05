// Money, numbers, dates and links, written the way the old Earn page wrote them. No imports, so format.check.ts can
// run this file with plain Node. Money uses Indian grouping ("₹1,00,000"); views use K, L (lakh) and Cr (crore).

export type Platform = "youtube" | "instagram" | "x" | "tiktok"

/** Each platform's full name and the colour of its dot (EARN-LIST-09). */
export const PLAT: Record<Platform, [name: string, colour: string]> = {
  youtube: ["YouTube Shorts", "#FF3B30"],
  instagram: ["Instagram Reels", "#D62976"],
  x: ["X", "var(--text)"],
  tiktok: ["TikTok", "#25F4EE"],
}
/** "YouTube", "Instagram", "X", "TikTok". */
export const platName = (p: Platform) => PLAT[p][0].split(" ")[0]

export const inr = (n: number | null | undefined, d = 0) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d })
/** Paise only when there are some: ₹240, ₹240.50. */
export const inr2 = (n: number | null | undefined) => inr(n, Number(n) % 1 ? 2 : 0)
export const num = (n: number | null | undefined) => Number(n || 0).toLocaleString("en-IN")
export const short = (n: number) =>
  n >= 1e7 ? (n / 1e7).toFixed(1).replace(/\.0$/, "") + " Cr"
    : n >= 1e5 ? (n / 1e5).toFixed(n < 1e6 ? 2 : 1).replace(/\.?0+$/, "") + " L"
      : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K"
        : String(n || 0)

/** "2d 5h left", "3h 10m left", "4m left", "Ended". */
export function until(t: number | null | undefined, now = Date.now() / 1000) {
  if (!t) return ""
  const s = t - now
  if (s <= 0) return "Ended"
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  return d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : `${m}m left`
}
/** "24 Nov"; with the year when it is not this year, so "3 Jan" is never ambiguous (Q-46). */
export function date(t: number | null | undefined) {
  if (!t) return ""
  const d = new Date(t * 1000)
  const year = d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" as const } : {}
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...year })
}
export const ago = (t: number, now = Date.now() / 1000) => {
  const s = now - t
  return s < 3600 ? Math.max(1, Math.floor(s / 60)) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"
}

/** Only http and https links are followed; anything else becomes "#". */
export const safeUrl = (u: string | null | undefined) => (/^https?:\/\//i.test(u || "") ? (u as string) : "#")
/** A broken %-sequence in the address is kept as typed instead of stopping the page (Q-33). */
export function safeDecode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

type Rate = { rate_per_1k: number; min_views?: number; max_per_clip?: number }
/** What one clip with this many views earns: nothing below the minimum, never more than the most per clip. */
export function payFor(views: number, c: Rate) {
  if (views < (c.min_views || 0)) return 0
  const a = (views / 1000) * c.rate_per_1k
  return c.max_per_clip ? Math.min(a, c.max_per_clip) : a
}

/** The calculator's views slider (0 to 100) on a log scale from 1K to 10L, rounded to two figures: 51,300 is 51,000. */
export function sliderViews(v: number) {
  const raw = 1000 * Math.pow(1000, v / 100)
  const step = Math.pow(10, Math.max(2, Math.floor(Math.log10(raw)) - 1))
  return Math.round(raw / step) * step
}
/** One clip, and a month at `perWeek` clips a week (4.3 weeks, to the nearest ₹100). */
export function calc(views: number, perWeek: number, c: Rate) {
  const one = payFor(views, c)
  return { one, month: Math.round((one * perWeek * 4.3) / 100) * 100 }
}

/**
 * Which platform a clip link is on, and the account when the link shows it. The rules match the server's
 * (studio/earn.py parse_link, Q-36); the messages are the short hints shown in the link field. Null when empty.
 */
export function parseLink(raw: string): { platform: Platform; handle: string } | { err: string } | null {
  const u = (raw || "").trim()
  if (!u) return null
  let p: URL
  try {
    p = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u)
  } catch {
    return { err: "That isn't a link." }
  }
  const h = p.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "")
  const parts = p.pathname.split("/").filter(Boolean)
  if (["youtube.com", "youtu.be", "music.youtube.com"].includes(h)) {
    const id = h === "youtu.be" ? parts[0]
      : ["shorts", "live", "embed"].includes(parts[0]) ? parts[1]
        : parts[0] === "watch" ? p.searchParams.get("v") : ""
    return /^[\w-]{11}$/.test(id || "") ? { platform: "youtube", handle: "" } : { err: "Copy the Share link of your Short." }
  }
  if (["instagram.com", "instagr.am"].includes(h)) {
    const kinds = ["reel", "reels", "p", "tv"]
    const i = parts.findIndex((x) => kinds.includes(x))
    if (i < 0 || !/^[\w-]{5,40}$/.test(parts[i + 1] || "")) return { err: "Copy the reel's link, not your profile." }
    return { platform: "instagram", handle: i === 1 ? "@" + parts[0].toLowerCase() : "" }
  }
  if (["x.com", "twitter.com", "mobile.twitter.com", "fxtwitter.com", "vxtwitter.com"].includes(h)) {
    return parts[1] === "status" && /^\d+$/.test(parts[2] || "") ? { platform: "x", handle: "@" + parts[0].toLowerCase() } : { err: "Copy the post's link." }
  }
  if (["tiktok.com", "vm.tiktok.com", "vt.tiktok.com"].includes(h)) {
    return parts[0]?.startsWith("@") && parts[1] === "video" && /^\d+$/.test(parts[2] || "")
      ? { platform: "tiktok", handle: parts[0].toLowerCase() }
      : { err: "Paste the full tiktok.com/@you/video/… link." }
  }
  return { err: "YouTube, Instagram, X and TikTok links only." }
}
