// What a composer holds until "Make clips" is pressed, and how it is sent (APP-COMP, APP-UPL).
//
// Each page keeps its own draft (Home, All videos and every creator), so a link typed for one creator never shows
// up under another (APP-COMP-11). Drafts live in memory: a reload empties them. They are plain objects changed in
// place, like the old page; redraw() tells the composer on screen to draw again. Sending carries on when the
// person moves to another page, and its results are waiting when they come back.

import { useSyncExternalStore } from "react"
import { api, ApiError, errorText, send, signIn } from "@/app/api"
import { getStatus } from "@/app/sync"
import { toast } from "@/app/toast"

export type Preview = { title: string; uploader?: string; duration?: number; is_live?: boolean; thumb?: string }
export type LinkRow = { id: string; url: string; state: "wait" | "ok" | "bad" | "done"; info?: Preview; msg?: string; sending?: boolean }
export type FileRow = { id: string; file: File; src: string; dur: number; state: "ready" | "up" | "done" | "error"; pct: number; err: string }
export type Draft = { files: FileRow[]; links: LinkRow[]; note: string | null; busy: boolean; queued: boolean }
export type JobOptions = {
  max_clips: number | null
  min_len: number | null
  max_len: number | null
  captions: boolean
  style: string
  layout: string
  quality: number | null
  range_start?: number
  range_end?: number
}

const DRAFTS: Record<string, Draft> = {}
let version = 0
const subs = new Set<() => void>()

export const draft = (key: string) => (DRAFTS[key] ??= { files: [], links: [], note: null, busy: false, queued: false })
export function redraw() {
  version++
  subs.forEach((f) => f())
}
/** The draft for `key` ("overview", "library" or "c:<creator id>"), redrawn when anything in any draft changes. */
export function useDraft(key: string) {
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => version)
  return draft(key)
}

/**
 * The composer on screen for each draft registers how to start it, so a "Make clips" that waited for a link
 * lookup starts by itself once the lookup ends, but only while that page is still open (as before).
 */
export const starters = new Map<string, () => void>()

/* ---------------------------------------------------------------- links */
export const isChannel = (u: string) =>
  /^(https?:\/\/)?(www\.)?(twitch\.tv|kick\.com)\/[A-Za-z0-9_]+\/?$/.test(u) || /youtube\.com\/(@[^/]+|channel\/[^/]+)\/?(live|videos|streams)?\/?$/.test(u)
export const looksLink = (u: string) => /^https?:\/\/([\w-]+\.)*(youtube\.com|youtu\.be|twitch\.tv|kick\.com)\//i.test(u)
const fullLink = (u: string) =>
  /[?&]v=[\w-]{11}\b|youtu\.be\/[\w-]{11}\b|\/(shorts|live|embed)\/[\w-]{11}\b|twitch\.tv\/videos\/\d{6,}|clips\.twitch\.tv\/\w|twitch\.tv\/\w+\/clip\/\w|kick\.com\/[\w-]+\/(videos?|clips?)\/[\w-]{6,}/i.test(u)

export const batchMax = () => getStatus()?.max_batch || 5
export const batchUsed = (A: Draft) => A.files.length + A.links.filter((l) => l.state !== "bad").length
export const canGo = (A: Draft) => !A.busy && (A.files.length > 0 || A.links.some((l) => l.state === "ok"))
const newId = () => Math.random().toString(36).slice(2)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const VIDEO_EXT = /\.(mp4|mov|mkv|webm|m4v|ts|flv)$/i

/** The server checks the link (GET /api/preview). A dropped request is tried once more after 800ms (APP-COMP-05). */
async function lookUp(u: string) {
  const get = () => api<Preview>("/api/preview?url=" + encodeURIComponent(u))
  try {
    return await get()
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 0) throw e
    await sleep(800)
    try {
      return await get()
    } catch (e2) {
      if (e2 instanceof ApiError && e2.status === 0) throw new Error("Couldn't reach ClipCrest to check that link. Check your connection and paste it again.")
      throw e2
    }
  }
}

/** A link moves out of the box into the list at once; the box is free for the next one (APP-COMP-04). */
function takeLink(key: string, u: string, input: HTMLInputElement | null) {
  const A = draft(key)
  if (A.links.some((l) => l.url === u && l.state !== "bad")) {
    A.note = null
    if (input) input.value = ""
    return redraw()
  }
  if (batchUsed(A) >= batchMax()) {
    A.note = `You can send up to ${batchMax()} videos at a time. Remove one first.`
    return redraw()
  }
  const l: LinkRow = { id: newId(), url: u, state: "wait" }
  A.links.push(l)
  A.note = null
  if (input) input.value = ""
  redraw()
  lookUp(u)
    .then((info) => Object.assign(l, { state: "ok", info }), (e: Error) => Object.assign(l, { state: "bad", msg: e.message }))
    .then(() => {
      redraw()
      if (A.queued && !A.links.some((x) => x.state === "wait")) {
        A.queued = false
        const start = starters.get(key)
        if (canGo(A) && start) start()
        else {
          redraw()
          if (!canGo(A)) toast("That link couldn't be used. The reason is shown on it.", "bad")
        }
      }
    })
}

let linkTimer = 0
/** While typing: tell a channel from a video, and take a video link (APP-COMP-02). */
export function onLink(key: string, input: HTMLInputElement) {
  clearTimeout(linkTimer)
  const A = draft(key), u = input.value.trim()
  if (!u) {
    A.note = null
    return redraw()
  }
  if (isChannel(u)) {
    A.note = "That's a channel, not a video. To clip their live streams, add them as a creator and press Start recording."
    return redraw()
  }
  if (!looksLink(u)) {
    A.note = u.length > 10 ? "Paste a full YouTube, Twitch or Kick video link." : null
    return redraw()
  }
  A.note = null
  redraw()
  if (fullLink(u)) return takeLink(key, u, input)
  linkTimer = window.setTimeout(() => input.value.trim() === u && takeLink(key, u, input), 900) // other shapes: once typing stops
}

/** Enter in the box takes a link-looking text at once (APP-COMP-03). Returns true when it did. */
export function enterLink(key: string, input: HTMLInputElement) {
  const u = input.value.trim()
  if (!u || !looksLink(u)) return false
  clearTimeout(linkTimer)
  takeLink(key, u, input)
  return true
}

/* ---------------------------------------------------------------- files */
/** Picked or dropped files: only videos within the limits (APP-UPL-03). */
export function attach(key: string, list: FileList | File[] | null | undefined) {
  const A = draft(key)
  const mb = getStatus()?.max_upload_mb || 2048 // Q-11: the same number in the check and in the message
  let full = false
  for (const f of list ?? []) {
    if (!(f.type.startsWith("video/") || VIDEO_EXT.test(f.name))) {
      toast(`${f.name} is not a video file.`, "bad")
      continue
    }
    if (f.size > mb * 1024 * 1024) {
      toast(`${f.name} is over the ${mb} MB limit.`, "bad")
      continue
    }
    if (A.files.some((x) => x.file.name === f.name && x.file.size === f.size)) continue
    if (batchUsed(A) >= batchMax()) {
      full = true
      continue
    }
    A.files.push({ id: newId(), file: f, src: URL.createObjectURL(f), dur: 0, state: "ready", pct: 0, err: "" })
  }
  if (full) toast(`You can send up to ${batchMax()} videos at a time. Start these, then add more.`, "bad")
  redraw()
}

/** ✕ on a row. Nothing can be removed while sending (APP-UPL-09). */
export function remove(key: string, id: string) {
  const A = draft(key)
  if (A.busy) return
  A.links = A.links.filter((l) => l.id !== id)
  const f = A.files.find((x) => x.id === id)
  if (f) URL.revokeObjectURL(f.src)
  A.files = A.files.filter((x) => x.id !== id)
  if (!A.links.some((l) => l.state === "wait")) A.queued = false
  redraw()
}

/* ---------------------------------------------------------------- sending */
type UploadError = Error & { final?: boolean }

/**
 * A big file goes in pieces (anything standing in front of the app refuses one huge request), two at a time, and a
 * piece that fails is sent again up to 3 more times, unless the server refused it for good (APP-UPL-06).
 */
async function sendBig(f: FileRow, who: string, options: JobOptions) {
  const file = f.file
  const s = await send<{ id: string; part: number; parts: number }>("/api/upload/start", { name: file.name, size: file.size, options, creator: who })
  const sent: number[] = new Array(s.parts).fill(0)
  const show = () => {
    f.pct = Math.min(99, Math.round((sent.reduce((a, b) => a + b, 0) / file.size) * 100))
    redraw()
  }
  const put = (i: number) =>
    new Promise<void>((ok, fail) => {
      const x = new XMLHttpRequest()
      x.open("PUT", `/api/upload/${s.id}/${i}`)
      x.setRequestHeader("Content-Type", "application/octet-stream")
      x.upload.onprogress = (e) => {
        sent[i] = e.loaded
        show()
      }
      x.onload = () => {
        if (x.status === 401) return signIn()
        if (x.status >= 200 && x.status < 300) {
          sent[i] = Math.min(s.part, file.size - i * s.part)
          show()
          return ok()
        }
        const err: UploadError = new Error(errorText(x.responseText, "Upload failed"))
        err.final = x.status >= 400 && x.status < 500 && x.status !== 408 && x.status !== 429
        fail(err)
      }
      x.onerror = x.ontimeout = () => fail(new Error("Upload failed. Check your connection."))
      x.send(file.slice(i * s.part, Math.min(file.size, (i + 1) * s.part)))
    })
  let next = 0
  const worker = async () => {
    while (next < s.parts) {
      const i = next++
      for (let tries = 0; ; tries++) {
        try {
          await put(i)
          break
        } catch (e) {
          sent[i] = 0
          if ((e as UploadError).final || tries >= 3) throw e
          await sleep(1500 * (tries + 1))
        }
      }
    }
  }
  try {
    await Promise.all([worker(), worker()])
    await send(`/api/upload/${s.id}/finish`, {})
    f.pct = 100
    redraw()
  } catch (e) {
    next = s.parts // stop the other sender
    api(`/api/upload/${s.id}`, { method: "DELETE" }).catch(() => {})
    throw e
  }
}

/** Up to one piece in size: one request, with progress (APP-UPL-05). Bigger: in pieces. */
function sendFile(f: FileRow, who: string, options: JobOptions) {
  const part = getStatus()?.upload_part_mb
  if (part && f.file.size > part * 1048576) return sendBig(f, who, options)
  return new Promise<void>((ok, fail) => {
    const x = new XMLHttpRequest(), fd = new FormData()
    fd.append("file", f.file)
    fd.append("options", JSON.stringify(options))
    fd.append("creator", who)
    x.open("POST", "/api/upload")
    x.upload.onprogress = (e) => {
      if (!e.lengthComputable) return
      f.pct = Math.round((e.loaded / e.total) * 100)
      redraw()
    }
    x.onload = () => {
      if (x.status === 401) return signIn()
      if (x.status >= 200 && x.status < 300) return ok()
      fail(new Error(errorText(x.responseText, "Upload failed")))
    }
    x.onerror = () => fail(new Error("Upload failed. Check your connection."))
    x.send(fd)
  })
}

/**
 * "Make clips" (APP-COMP-23): a link still in the box is taken first; if a link is still being looked up, it starts
 * by itself when the lookup ends. Every ready link, then every file, is sent one at a time; what failed stays in
 * the list with its reason. `done` gets how many started and how many failed.
 */
export async function makeClips(key: string, o: { input: HTMLInputElement | null; who: string; options: JobOptions; done: (started: number, failed: number) => void }) {
  const A = draft(key)
  if (A.busy) return
  const typed = o.input?.value.trim()
  if (typed && looksLink(typed) && !isChannel(typed)) {
    clearTimeout(linkTimer)
    takeLink(key, typed, o.input)
  }
  if (A.links.some((l) => l.state === "wait")) {
    A.queued = true
    redraw()
    toast("Finding the video first. Clipping starts as soon as it's found.")
    return
  }
  if (!canGo(A)) {
    toast(A.note || "Paste a YouTube, Twitch or Kick video link, or add a video file first.", "bad")
    o.input?.focus()
    return
  }
  A.busy = true
  redraw()
  let started = 0, failed = 0
  for (const l of A.links.filter((x) => x.state === "ok")) {
    l.sending = true
    redraw()
    try {
      await send("/api/jobs", { url: l.url, options: o.options, creator: o.who })
      l.state = "done"
      started++
    } catch (e) {
      Object.assign(l, { state: "bad", msg: (e as Error).message })
      failed++
    }
    l.sending = false
    redraw()
  }
  for (const f of A.files) {
    Object.assign(f, { state: "up", pct: 0 })
    redraw()
    try {
      await sendFile(f, o.who, o.options)
      f.state = "done"
      started++
    } catch (e) {
      Object.assign(f, { state: "error", err: (e as Error).message })
      failed++
    }
    redraw()
  }
  A.links = A.links.filter((l) => l.state !== "done")
  A.files = A.files.filter((f) => (f.state === "done" ? (URL.revokeObjectURL(f.src), false) : true))
  A.busy = false
  redraw()
  if (started) toast(`${started === 1 ? "Your video is" : started + " videos are"} being clipped now.`, "ok")
  else if (failed) toast("Nothing was started. The reason is shown on the video.", "bad")
  o.done(started, failed)
}
