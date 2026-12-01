// What the Earn page asks the server, and how it says things back (EARN-LOAD, EARN-ERR-01, EARN-TOAST-01).
// Earn changes never reach /api/sync, so the page loads its data once and refetches after each change it makes.
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast as sonner } from "sonner"
import { OFFLINE } from "@/app/api"
import type { Platform } from "./format"

export type State = "open" | "soon" | "starts" | "full" | "ended" | "paused" | "draft"
export type Board = { name: string; clips?: number; views: number; earned: number }
export type Campaign = {
  id: string; slug: string; title: string; creator_name: string; creator_url: string; tagline: string; brief: string
  rules: string[]; platforms: Platform[]; required_tag: string; category: string
  rate_per_1k: number; min_views: number; max_per_clip: number; budget: number; hold_days: number
  status: string; state: State; open: boolean; starts_at: number | null; ends_at: number | null
  cover: string; accent: string; remaining: number; used_pct: number; clips: number; views: number; clippers: number
  member: boolean
  sources?: string[] // members and admins only
  leaderboard?: Board[] // the detail answer only
}
export type User = { id: string; email: string; name: string; is_admin: boolean; verified: boolean }
export type Overview = {
  overview: { live: number; live_budget: number; paid_out: number; clippers: number; views: number }
  campaigns: Campaign[]
  leaderboard: Board[]
  user: User | null
  accounts: boolean
  earn_only: boolean
  download_url: string
}
export type Profile = Record<"display_name" | "whatsapp" | "upi" | "city" | Platform, string> & { complete: boolean }
export type Checks = { owner?: boolean | null; after_start?: boolean | null; tag?: boolean | null }
export type Submission = {
  id: number; campaign_id: string; campaign: string; platform: Platform; url: string; submitted_at: number
  views: number; views_source: string; checks: Checks; has_proof: boolean
  status: "pending" | "approved" | "paid" | "rejected"; amount: number; estimate: number; review_note: string
  ready_at: number; ready: boolean
}
export type Payout = { id: number; amount: number; ref: string; clips: number; created_at: number; upi: string }
export type Me = {
  profile: Profile
  joined: string[]
  submissions: Submission[]
  totals: { pending_estimate: number; owed: number; paid: number; views: number; clips: number }
  payouts: Payout[]
}

/**
 * The old page's api(): JSON or a form in, JSON out. A failure throws the server's words, or "Something went
 * wrong. Try again.". A file the server or a proxy turned away for its size says so. It never sends anyone to
 * /login: this page is public, and a failed /api/earn/me just means signed out (EARN-LOAD-01).
 */
export async function api<T = unknown>(path: string, opt: { method?: string; body?: unknown } = {}): Promise<T> {
  const form = opt.body instanceof FormData
  const init: RequestInit = { method: opt.method || "GET", credentials: "same-origin" }
  if (form) init.body = opt.body as FormData
  else if (opt.body !== undefined) {
    init.body = JSON.stringify(opt.body)
    init.headers = { "Content-Type": "application/json" }
  }
  let r: Response
  try {
    r = await fetch(path, init)
  } catch {
    throw new Error(OFFLINE)
  }
  const d = (await r.json().catch(() => null)) as { detail?: unknown } | null
  if (r.status === 413 || (r.status === 502 && form)) throw new Error("That file is too big. Use an image under 8 MB.")
  // a list of problems (Q-49) or no reason at all gives the plain sentence
  if (!r.ok) throw new Error(typeof d?.detail === "string" && d.detail ? d.detail : "Something went wrong. Try again.")
  return d as T
}

/** One message at a time at the bottom of the screen, for 4.2 seconds: "ok" green, "bad" red, "" plain. */
export function toast(msg: string, kind: "" | "ok" | "bad" = "") {
  sonner.dismiss()
  const o = { duration: 4200 }
  if (kind === "ok") sonner.success(msg, o)
  else if (kind === "bad") sonner.error(msg, o)
  else sonner(msg, o)
}

const once = { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } as const

/**
 * The public overview and, when someone is signed in, their own Earn data. `ready` once both have answered; until
 * then the page shows its fixed first values. A failed /api/earn/me counts as signed out.
 */
export function useEarn() {
  const ov = useQuery({ queryKey: ["earn", "overview"], queryFn: () => api<Overview>("/api/earn/public/overview"), ...once })
  const signedIn = !!ov.data?.user
  const me = useQuery({ queryKey: ["earn", "me"], queryFn: () => api<Me>("/api/earn/me"), enabled: signedIn, ...once })
  const ready = !!ov.data && (!signedIn || me.isSuccess || me.isError)
  const d = ready ? ov.data : undefined
  return {
    d,
    me: d?.user && me.data ? me.data : undefined,
    user: d?.user && me.data ? d.user : null,
    error: ov.error,
    ready,
  }
}

/** Everything Earn shows, loaded again: after joining, sending, removing, a proof, a profile or a confirmed email. */
export function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ["earn"] })
}

export const campaignQuery = (slug: string) => ({
  queryKey: ["earn", "campaign", slug],
  queryFn: () => api<Campaign>("/api/earn/public/campaigns/" + encodeURIComponent(slug)),
  ...once,
})

/** Where a campaign stands; older answers had only `open` and `status`. */
export const stateOf = (c: Campaign) => c.state || (c.open ? "open" : c.status)
/** Announced, or live but not started: the cover shows a lock. */
export const isLocked = (c: Campaign) => c.state === "soon" || c.state === "starts"

/** The address that signs up and comes back to `next`; with sign-in off there is nothing to sign up for. */
export const signupHref = (next: string, accounts: boolean | undefined) =>
  accounts === false ? next : "/signup?next=" + encodeURIComponent(next)
