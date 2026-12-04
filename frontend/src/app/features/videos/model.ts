// What the server sends about videos and clips, the little formatting helpers, the selection, and the clip
// actions that are not drawn (copy, delete, zip). Shared by the Videos view, Home and the creator pages.

import { useSyncExternalStore } from "react"
import { api } from "@/app/api"
import { ask } from "@/app/confirm"
import { patchSync, refreshSync, useJobs } from "@/app/sync"
import { toast } from "@/app/toast"
import type { JobStatus } from "@/app/types"

export type Post = { status: string; account_name: string; due_at: number; url?: string; error?: string }

export type VClip = {
  id: string
  status: "queued" | "rendering" | "done" | "error" | string
  start: number
  end: number
  cover?: string
  file?: string
  version?: number
  score?: number
  judges?: { words: number; reaction?: number } | null
  reason?: string
  hook?: string
  title?: string
  hooks?: string[] // the AI's ideas for the hook, its first choice first; fewer than 2: no choice
  titles?: string[]
  description?: string
  hashtags?: string[]
  captions?: boolean
  style?: string
  layout?: string
  posts?: Record<string, Post>
  error?: string | null
  /** Set by the clip editor's "Load this part": a new piece of the video is being downloaded for this clip. */
  fetching?: boolean
  fetch_error?: string | null
  /** The AI's own start and end, kept for the editor's "Reset to AI suggestion". */
  ai_start?: number
  ai_end?: number
  facecam?: number[] | null
  /** Set in the clip editor: parts cut out of the middle, where the picture sits over time, and caption changes. */
  cuts?: [number, number][]
  frame?: { t: number; x: number }[]
  caption_edits?: Record<string, { w?: string; hide?: boolean; hl?: boolean }>
  /** Split screen: the two people, as boxes in fractions of the picture (the first goes on top); null: not found yet. */
  split?: { x: number; y: number; w: number; h: number }[] | null
  /** Split screen, shot by shot on the video's clock: two boxes in two-person shots, null in close-ups (there the
      picture follows `frame`, as in Fill screen). */
  split_shots?: { t0: number; t1: number; boxes: { x: number; y: number; w: number; h: number }[] | null }[]
  /** The speakers have been looked for once, when the clip was first made. */
  tracked?: boolean
}

/** A recording's numbers, sent while it is live (studio/live.py). */
export type LiveData = {
  elapsed: number
  buffer_sec: number
  every_min?: number
  checks: number
  skipped?: number
  rejected?: number
  pending_clips: number
  level: number[]
  chat?: number[] | null
  verdicts?: { t: number; transcript?: number | null; reaction?: number | null; result: string }[]
  lines: string[]
}

export type VJob = {
  id: string
  kind?: string
  status: JobStatus
  creator: string | null
  clips: VClip[]
  title?: string
  uploader?: string
  source: { type?: string; name?: string; url?: string }
  duration?: number
  thumb?: boolean
  progress?: number
  stage?: string
  step?: number
  step_took?: number[]
  step_secs?: number
  fetching?: string
  took?: number
  error?: string | null
  ai?: { note?: string }
  options?: { captions?: boolean; style?: string; layout?: string }
  live?: LiveData
}

/** The synced videos, with the fields this feature reads. */
export const useVJobs = () => useJobs() as unknown as VJob[]

export const busyJob = (j: VJob) => j.status === "queued" || j.status === "running"
export const busyClip = (c: VClip) => c.status === "queued" || c.status === "rendering"
export const media = (j: VJob, file = "") => `/media/${encodeURIComponent(j.id)}/${file}`

/** Stop a recording after asking (APP-LIVE-08). Shown as stopped at once; the server is told in the background.
 * Used by the live card here and by the creator page's Stop buttons. */
export async function stopRecording(jid: string) {
  if (!(await ask("Stop recording?", "Clips already made are kept. The rest of the buffer is cleared.", "Stop recording", true))) return
  patchSync((d) => ({
    ...d,
    jobs: d.jobs.map((x) => (x.id === jid ? { ...x, status: "done" as const, stage: "Stopped by you" } : x)),
    creators: d.creators.map((c) => (c.live_job === jid ? { ...c, live_job: null } : c)),
  }))
  toast("Recording stopped. Clips already made are kept.", "ok")
  api(`/api/live/${encodeURIComponent(jid)}/stop`, { method: "POST" })
    .catch((e: Error) => toast(e.message, "bad"))
    .finally(refreshSync)
}

/** 75 → "1:15", 3725 → "1:02:05". */
export function fmt(s: number | undefined) {
  const t = Math.max(0, Math.round(s || 0)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60)
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(t % 60).padStart(2, "0")
}
/** A posting time: "Tue 14:30". */
export const clock = (t: number) => new Date(t * 1000).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })
export const fmtSize = (b: number) => (b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(b / 1e6)) + " MB")
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

/* ---------------------------------------------------------------- selection (APP-VID-18)
   Keys are "j:<video>" for a whole video and "c:<video>:<clip>" for one clip. Kept in memory, so it survives
   moving between views and is gone after a reload. */
let sel = new Set<string>()
const subs = new Set<() => void>()
function setSel(next: Set<string>) {
  sel = next
  subs.forEach((f) => f())
}
export const useSelection = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => sel)

export const selection = {
  /** Tick or untick one item. Ticking a video drops its single clips: the video covers them. */
  set(key: string, on: boolean, job?: VJob) {
    const next = new Set(sel)
    if (on) next.add(key)
    else next.delete(key)
    if (key.startsWith("j:") && job) job.clips.forEach((c) => next.delete(`c:${job.id}:${c.id}`))
    setSel(next)
  },
  /** Every video in this list that is finished (not queued, running or live). */
  all(list: VJob[]) {
    const next = new Set(sel)
    for (const j of list) {
      if (busyJob(j) || j.status === "live") continue
      next.add("j:" + j.id)
      j.clips.forEach((c) => next.delete(`c:${j.id}:${c.id}`))
    }
    setSel(next)
  },
  clear: () => setSel(new Set()),
  /** Forget what is no longer there (deleted here or elsewhere). */
  prune(jobs: VJob[]) {
    const next = new Set([...sel].filter((k) => {
      const [kind, jid, cid] = k.split(":"), j = jobs.find((x) => x.id === jid)
      return j && (kind === "j" || j.clips.some((c) => c.id === cid))
    }))
    if (next.size !== sel.size) setSel(next)
  },
}

export function selParts(s: Set<string>) {
  const videos: string[] = [], clips: [string, string][] = []
  for (const k of s) {
    const p = k.split(":")
    if (p[0] === "j") videos.push(p[1])
    else clips.push([p[1], p[2]])
  }
  return { videos, clips }
}

/** Every finished clip the selection covers, as "video.clip" ids for the zip. */
export function selClips(s: Set<string>, jobs: VJob[]) {
  const { videos, clips } = selParts(s), out = new Set<string>()
  const job = (id: string) => jobs.find((j) => j.id === id)
  videos.forEach((id) => job(id)?.clips.forEach((c) => c.status === "done" && out.add(id + "." + c.id)))
  clips.forEach(([j, c]) => job(j)?.clips.find((x) => x.id === c)?.status === "done" && out.add(j + "." + c))
  return [...out]
}

/* ---------------------------------------------------------------- actions */
/** Several clips as one zip (APP-VID-20). */
export function zipDownload(ids: string[]) {
  if (!ids.length) return toast("None of those clips are ready to download yet.")
  if (ids.length > 150) return toast("That is a lot at once. Download up to 150 clips at a time.", "bad")
  toast(ids.length === 1 ? "Preparing your clip…" : `Preparing ${ids.length} clips as one download…`, "ok")
  const a = document.createElement("a")
  a.href = "/api/clips.zip?ids=" + encodeURIComponent(ids.join(","))
  a.download = ""
  document.body.append(a)
  a.click()
  a.remove()
}

/** Runs an action; a failure becomes a red toast with the server's words (APP-ERR-10). */
export async function attempt(fn: () => Promise<unknown>) {
  try {
    await fn()
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), "bad")
  }
}

export const copyPostText = (c: VClip) =>
  attempt(async () => {
    await navigator.clipboard.writeText(`${c.title ?? ""}\n\n${c.description ?? ""}\n\n${(c.hashtags || []).map((h) => "#" + h).join(" ")}`)
    toast("Post text copied", "ok")
  })

export const deleteClip = (j: VJob, c: VClip) =>
  attempt(async () => {
    if (!(await ask("Delete this clip?", "The clip is removed for good. The video and its other clips stay.", "Delete clip", true))) return
    await api(`/api/jobs/${encodeURIComponent(j.id)}/clips/${encodeURIComponent(c.id)}`, { method: "DELETE" })
    patchSync((d) => ({ ...d, jobs: d.jobs.map((x) => (x.id === j.id ? { ...x, clips: x.clips.filter((k) => k.id !== c.id) } : x)) }))
    toast("Clip deleted", "ok")
    await refreshSync()
  })

export const deleteJob = (j: VJob) =>
  attempt(async () => {
    if (!(await ask("Delete this video?", "The video and all of its clips are permanently deleted. This cannot be undone.", "Delete", true))) return
    await api(`/api/jobs/${encodeURIComponent(j.id)}`, { method: "DELETE" })
    toast("Deleted")
    await refreshSync()
  })
