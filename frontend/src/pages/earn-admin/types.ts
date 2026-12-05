// What the Earn admin endpoints send (studio/earn.py).

export type Status = "draft" | "soon" | "live" | "paused" | "ended"
export type SubStatus = "pending" | "approved" | "rejected" | "paid"

export type Campaign = {
  id: string; slug: string; title: string; creator_name: string; creator_url: string; tagline: string; brief: string; category: string
  rules: string[]; sources?: string[]; raw_rules?: string; raw_sources?: string; platforms: string[]; required_tag: string
  rate_per_1k: number; min_views: number; max_per_clip: number; budget: number; hold_days: number
  status: Status; starts_at: number | null; ends_at: number | null; cover: string; accent: string
  committed: number; remaining: number; used_pct: number; clips: number; clippers: number; pending: number
  open: boolean; state: "open" | "soon" | "starts" | "full" | "ended" | "paused" | "draft"
}

export type Summary = {
  counts: Record<SubStatus, number>; pending: number; owed_total: number; owed_people: number
  settings: { youtube_ready: boolean; youtube_from_env: boolean; youtube_hint: string }
  overview: { paid_out: number; live_budget: number }
}

export type Submission = {
  id: number; campaign: string; platform: string; url: string; note: string; submitted_at: number; posted_at: number | null
  views: number; views_at: number | null; views_source: "api" | "manual" | ""; has_proof: boolean; status: SubStatus
  amount: number; estimate: number; review_note: string; ready_at: number; ready: boolean
  checks: { owner?: boolean | null; owner_detail?: string; after_start?: boolean | null; tag?: boolean | null; title?: string }
  clipper: { name: string; email: string; whatsapp: string; handle: string }
}
export type Queue = { items: Submission[]; counts: Record<SubStatus, number> }

export type Clipper = {
  id: string; email: string; name: string; email_confirmed: boolean; whatsapp: string; upi: string; city: string
  handles: Record<string, string>; profile_complete: boolean; campaigns: string[]
  clips: number; views: number; owed: number; paid: number; pending: number
}

export type Owed = {
  owed: { user_id: string; clips: number; amount: number; views: number; name: string; upi: string; whatsapp: string; email: string }[]
  payouts: { id: number; amount: number; ref: string; upi: string; clips: number; created_at: number; name: string; email: string }[]
}
