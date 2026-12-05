// Money, numbers and dates on the Earn admin. Always written the Indian way ("1,00,000", en-IN), whatever the
// browser's language (Q-98). No imports, so format.check.ts can run with plain node.

const IN = "en-IN"

/** "₹45,000", or "₹240.50" when there are paise. `d` fixes the number of decimals. */
export function inr(n: unknown, d?: number) {
  const v = Number(n || 0), f = d ?? (v % 1 ? 2 : 0)
  return "₹" + v.toLocaleString(IN, { maximumFractionDigits: f, minimumFractionDigits: f })
}
export const num = (n: unknown) => Number(n || 0).toLocaleString(IN)
export const date = (t: number | null | undefined) =>
  t ? new Date(t * 1000).toLocaleString(IN, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"
/** When a campaign opens, in the "Not open yet" note and the Go live message. */
export const fmtWhen = (t: number | null) => new Date((t || 0) * 1000).toLocaleString(IN, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
/** "4m ago", "3h ago", "2d ago". */
export function ago(t: number | null, now = Date.now() / 1000) {
  const s = now - (t || 0)
  return s < 3600 ? Math.max(1, Math.floor(s / 60)) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"
}

/** A date for an <input type="datetime-local">, in local time ("2026-11-26T14:30"), or "" for none. */
export function toLocalInput(t: number | null | undefined) {
  if (!t) return ""
  const d = new Date(t * 1000)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
/** Back from the input: seconds since 1970, or null when it is empty. */
export const fromLocalInput = (v: unknown) => (v ? new Date(String(v)).getTime() / 1000 : null)

/** The live line under the Money fields (EADM-FORM-09). Null when there is no rate yet. */
export function budgetMath(budget: number, rate: number, cap: number) {
  if (!rate) return null
  return { views: num(Math.round((budget / rate) * 1000)), clip: inr(Math.min(50 * rate, cap || 1e12)) }
}

/** Only http(s) links are opened; anything else becomes "#". */
export const safeUrl = (u: string) => (/^https?:\/\//i.test(u || "") ? u : "#")
/** wa.me wants digits only. */
export const waLink = (w: string) => "https://wa.me/" + w.replace(/\D/g, "")

export const PLAT: Record<string, string> = { youtube: "YouTube", instagram: "Instagram", x: "X", tiktok: "TikTok" }
export const HANDLE_LABEL: Record<string, string> = { youtube: "YT", instagram: "IG", x: "X", tiktok: "TT" }
export const HANDLE_URL: Record<string, (h: string) => string> = {
  youtube: (h) => "https://www.youtube.com/" + (h.startsWith("@") ? h : "@" + h),
  instagram: (h) => "https://www.instagram.com/" + h.replace(/^@/, ""),
  x: (h) => "https://x.com/" + h.replace(/^@/, ""),
  tiktok: (h) => "https://www.tiktok.com/@" + h.replace(/^@/, ""),
}
