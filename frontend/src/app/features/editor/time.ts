// The editor's sums, kept apart from the page so time.check.ts can test them. Every time is in seconds on the
// original video's clock.

export type Span = { start: number; end: number }
export type Edge = keyof Span
/** Where the clip may go (lo..hi) and how long it may be (min..max). */
export type Limits = { lo: number; hi: number; min: number; max: number }
export type Word = { w: string; s: number; e: number; hl?: boolean }

export const clamp = (t: number, a: number, b: number) => Math.min(b, Math.max(a, t))
export const round = (t: number) => Math.round(t * 100) / 100

/** Move one edge to `t`. The other edge stays; the clip stays inside lo..hi and min..max seconds long. */
export function moveEdge(s: Span, edge: Edge, t: number, L: Limits): Span {
  if (edge === "start") return { start: round(clamp(t, Math.max(L.lo, s.end - L.max), Math.min(s.end - L.min, L.hi))), end: s.end }
  return { start: s.start, end: round(clamp(t, Math.max(s.start + L.min, L.lo), Math.min(s.start + L.max, L.hi))) }
}

/** The nearest word edge within `within` seconds (word starts for the start, word ends for the end), else t. */
export function snap(t: number, words: Word[], edge: Edge, within: number) {
  let best = t, d = within
  for (const w of words) {
    const x = edge === "start" ? w.s : w.e
    if (Math.abs(x - t) <= d) [best, d] = [x, Math.abs(x - t)]
  }
  return best
}

/** Clicking a word moves the edge on its side of the clip's middle. */
export const sideOf = (w: Word, s: Span): Edge => ((w.s + w.e) / 2 < (s.start + s.end) / 2 ? "start" : "end")

/* ---------------------------------------------------------------- undo and redo */
/** Everything the person changes, as one value so undo and redo cover all of it. */
export type History<T = Span> = { past: T[]; now: T; future: T[] }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** `next` becomes the state; `from` (what it was before a drag started) goes on the undo list. */
export const commit = <T,>(h: History<T>, next: T, from: T = h.now): History<T> =>
  same(from, next) ? { ...h, now: next } : { past: [...h.past, from].slice(-200), now: next, future: [] }
export const undo = <T,>(h: History<T>): History<T> =>
  h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h
export const redo = <T,>(h: History<T>): History<T> =>
  h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h

/* ---------------------------------------------------------------- cutting out the middle */
export type Cut = [number, number]
/** A piece of the clip between two splits, and whether it is cut out. */
export type Piece = { a: number; b: number; removed: boolean }

/** The cuts that count for the clip s: the ones strictly inside it and at least 0.2 s long, sorted. A cut that runs
    past an end no longer counts (it comes back if the end moves back). */
export const cutsIn = (cuts: Cut[], s: Span): Cut[] =>
  cuts.filter(([a, b]) => a > s.start && b < s.end && b - a >= 0.2 - 1e-9).sort((x, y) => x[0] - y[0])

/** How long the finished clip is: its length minus what is cut out. */
export const keptLen = (s: Span, cuts: Cut[]) => round(s.end - s.start - cutsIn(cuts, s).reduce((n, [a, b]) => n + b - a, 0))

/** Add [a, b] to the cuts, joining cuts that touch. */
export function addCut(cuts: Cut[], a: number, b: number): Cut[] {
  const out: Cut[] = []
  for (const c of [...cuts, [a, b] as Cut].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1]
    if (last && c[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], c[1])
    else out.push([c[0], c[1]])
  }
  return out
}

/** Take [a, b] out of the cuts ("Put it back"). */
export const putBack = (cuts: Cut[], a: number, b: number): Cut[] =>
  cuts.flatMap(([x, y]): Cut[] => (y <= a || x >= b ? [[x, y]] : ([[x, a], [b, y]] as Cut[]).filter(([p, q]) => q - p > 1e-9)))

/** The clip in pieces, cut at the splits and at the edges of the cuts. */
export function pieces(s: Span, splits: number[], cuts: Cut[]): Piece[] {
  const inside = cutsIn(cuts, s)
  const pts = [...new Set([s.start, ...splits, ...inside.flat(), s.end].filter((t) => t >= s.start && t <= s.end))].sort((x, y) => x - y)
  return pts.slice(1).map((b, i) => {
    const a = pts[i], m = (a + b) / 2
    return { a, b, removed: inside.some(([x, y]) => m > x && m < y) }
  })
}

/** Everything the editor changes, as one value: undo and redo cover all of it. */
export type Edit = Span & { splits: number[]; cuts: Cut[]; frame: Key[]; caps: CapEdits }

/** Split the clip at t. Null when t is not inside the clip or is within 0.2 s of another split or an end. */
export function split(e: Edit, t: number): Edit | null {
  t = round(t)
  const pts = pieces(e, e.splits, e.cuts).flatMap((p) => [p.a, p.b])
  if (t <= e.start || t >= e.end || pts.some((x) => Math.abs(x - t) < 0.2)) return null
  return { ...e, splits: [...e.splits, t].sort((a, b) => a - b) }
}

/** Cut out the piece a..b. The first or last piece moves the clip's start or end instead, because a cut must be
    inside the clip. Unchanged when nothing would be left. */
export function removePiece(e: Edit, a: number, b: number): Edit {
  const kept = pieces(e, e.splits, e.cuts).filter((p) => !p.removed && !(p.a === a && p.b === b))
  if (!kept.length) return e
  const splits = [...new Set([...e.splits, ...[a, b].filter((t) => t > e.start && t < e.end)])].sort((x, y) => x - y)
  if (a <= e.start) return { ...e, splits, start: kept[0].a }
  if (b >= e.end) return { ...e, splits, end: kept[kept.length - 1].b }
  return { ...e, splits, cuts: addCut(e.cuts, a, b) }
}

/** Video clock to the finished clip's clock (0 = the clip's start, cut parts left out). A time inside a cut
    lands where the cut starts. Times outside the clip carry on in a straight line. */
export function toJoined(t: number, s: Span, cuts: Cut[]) {
  let j = t - s.start
  for (const [a, b] of cutsIn(cuts, s)) j -= clamp(t, a, b) - a
  return j
}

/** The finished clip's clock back to the video's clock (a time at a join is the first one after the cut). */
export function toVideo(j: number, s: Span, cuts: Cut[]) {
  let t = s.start + j
  for (const [a, b] of cutsIn(cuts, s)) if (t >= a) t += b - a
  return t
}

/** The cut the time t is in, if any. */
export const cutAt = (t: number, s: Span, cuts: Cut[]) => cutsIn(cuts, s).find(([a, b]) => t >= a && t < b) ?? null

/* ---------------------------------------------------------------- where the picture sits (crop keyframes) */
/** x: 0 = the left edge of the picture, 0.5 = the middle, 1 = the right edge. t is on the video's clock. */
export type Key = { t: number; x: number }

/** The layouts in which the picture can be moved sideways (studio/render.py follows `frame` in these, and in Split
    screen's one-person shots), on wide videos. */
export const canMove = (layout: string, w: number, h: number) => w > h && ["crop", "zoom", "gameplay", "split"].includes(layout)

/** Where the picture sits at time t: in a straight line between keyframes, held before the first and after the
    last, and 0.5 (the middle) without any. */
export function xAt(frame: Key[], t: number) {
  if (!frame.length) return 0.5
  if (t <= frame[0].t) return frame[0].x
  for (let i = 1; i < frame.length; i++) {
    const p = frame[i - 1], n = frame[i]
    if (t <= n.t) return n.t - p.t < 1e-9 ? n.x : p.x + ((n.x - p.x) * (t - p.t)) / (n.t - p.t)
  }
  return frame[frame.length - 1].x
}

/** Set the position at time t: changes a keyframe within 0.05 s of it, or adds one. */
export function setKey(frame: Key[], t: number, x: number): Key[] {
  const k = { t: round(t), x: Math.round(clamp(x, 0, 1) * 1000) / 1000 }
  return [...frame.filter((f) => Math.abs(f.t - k.t) > 0.05), k].sort((a, b) => a.t - b.t)
}

/** The keyframes on the finished clip's clock, as the render moves the picture (keyframe times shifted like the words). */
export const joinedFrame = (frame: Key[], s: Span, cuts: Cut[]): Key[] => frame.map((k) => ({ t: toJoined(k.t, s, cuts), x: k.x }))

/* ---------------------------------------------------------------- caption changes */
export type CapEdit = { w?: string; hide?: boolean; hl?: boolean }
export type CapEdits = Record<string, CapEdit>
/** The key a caption change is saved under: the word's start, with 2 decimals. */
export const capKey = (s: number) => s.toFixed(2)

/** Which change belongs to which word: each change goes to the word starting nearest its key, within 0.25 s (as
    the render matches them). Returns word index -> key. Changes that match no word are kept but not used. */
export function matchEdits(words: { s: number }[], edits: CapEdits) {
  // ponytail: every change against every word (at most 2000 x a few thousand); sort both if clips ever get longer
  const best = new Map<number, { key: string; d: number }>()
  for (const key of Object.keys(edits)) {
    const t = Number(key)
    let i = -1, d = 0.25 + 1e-9
    words.forEach((w, j) => {
      if (Math.abs(w.s - t) < d) [i, d] = [j, Math.abs(w.s - t)]
    })
    const was = best.get(i)
    if (i >= 0 && (!was || d < was.d)) best.set(i, { key, d })
  }
  return new Map([...best].map(([i, v]) => [i, v.key]))
}

/** A caption word with the person's changes: the text shown, highlighted or not, hidden or not. */
export type CapWord = Word & { hl: boolean; hide: boolean; orig: string; aiHl: boolean; key: string; edited: boolean }
export function applyEdits(words: (Word & { hl?: boolean })[], edits: CapEdits): CapWord[] {
  const m = matchEdits(words, edits)
  return words.map((w, i) => {
    const key = m.get(i), e = key ? edits[key] : {}
    return { ...w, w: e.w ?? w.w, orig: w.w, aiHl: !!w.hl, hl: e.hl ?? !!w.hl, hide: !!e.hide, key: key ?? capKey(w.s), edited: !!key }
  })
}

/** Change one word: `patch` is merged into its change, and a field that is back to the original is left out (a
    word with nothing changed has no entry). At most 2000 words can be changed. */
export function editCap(caps: CapEdits, w: CapWord, patch: CapEdit): CapEdits {
  const cur: CapEdit = { ...caps[w.key], ...patch }
  if (cur.w === w.orig) delete cur.w
  if (cur.hl === w.aiHl) delete cur.hl
  if (!cur.hide) delete cur.hide
  const rest = { ...caps }
  delete rest[w.key]
  if (!Object.keys(cur).length) return rest
  return !(w.key in caps) && Object.keys(caps).length >= 2000 ? caps : { ...rest, [w.key]: cur }
}

/** The words the finished clip shows, on its own clock: hidden words and words in cut parts left out. */
export const joinWords = <W extends Word & { hide?: boolean }>(words: W[], s: Span, cuts: Cut[]): W[] =>
  words.filter((w) => !w.hide && !cutAt(w.s, s, cuts)).map((w) => ({ ...w, s: toJoined(w.s, s, cuts), e: toJoined(w.e, s, cuts) }))

/* ---------------------------------------------------------------- captions, as studio/render.py groups them */
/** Words shown together: at most `per`, at most 16 letters, split at pauses over 0.45 s and after . ? ! */
export function groups(words: Word[], per: number) {
  const out: Word[][] = []
  let cur: Word[] = []
  for (const w of words) {
    if (cur.length && (cur.length >= per || cur.reduce((n, x) => n + x.w.length, 0) + w.w.length > 16 || w.s - cur[cur.length - 1].e > 0.45 || /[.?!]$/.test(cur[cur.length - 1].w))) {
      out.push(cur)
      cur = []
    }
    cur.push(w)
  }
  if (cur.length) out.push(cur)
  return out
}

/** The caption on screen at time t of the clip s, and which of its words is being said (-1: none). */
export function captionAt(words: Word[], s: Span, t: number, per: number) {
  if (t < s.start || t > s.end) return null
  const inside = words.filter((w) => w.s >= s.start - 0.05 && w.s < s.end && w.w.trim())
  const g = groups(inside, per).find((g, i, all) => t >= g[0].s && t < (all[i + 1]?.[0].s ?? g[g.length - 1].e + 0.3))
  return g ? { words: g, on: g.findLastIndex((w) => w.s <= t) } : null
}

/* ---------------------------------------------------------------- showing times */
/** 62.34 → "1:02.3", 3725 → "1:02:05.0". */
export function stamp(t: number) {
  const d = Math.round(Math.max(0, t) * 10), h = Math.floor(d / 36000), m = Math.floor((d % 36000) / 600), s = (d % 600) / 10
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + s.toFixed(1).padStart(4, "0")
}

/** Seconds between ruler marks, so marks are at least 70 px apart. */
export function tickStep(pps: number) {
  return [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200].find((s) => s * pps >= 70) ?? 7200
}

/** The 900-second transcript window the server is asked for around `center` (in 300-second steps, so moving a
    little asks nothing new). */
export function wordWindow(center: number, duration: number) {
  const from = clamp(Math.round((center - 450) / 300) * 300, 0, Math.max(0, duration - 900))
  return { from, to: Math.min(duration || from + 900, from + 900) }
}

/** The caption lines of the clip as the render groups them (on the finished clip's clock, after the changes), each
    a list of words. Hidden words are listed too, in the line they would have been in, so they can be shown again.
    Words in cut parts are listed the same way (the page greys them out). */
export function captionLines(words: CapWord[], s: Span, cuts: Cut[], per: number): CapWord[][] {
  const inside = words.filter((w) => w.s >= s.start - 0.05 && w.s < s.end && w.orig.trim())
  const vis = inside.filter((w) => !w.hide && w.w.trim() && !cutAt(w.s, s, cuts))
  const joined = joinWords(vis, s, cuts)
  const back = new Map<Word, CapWord>(joined.map((j, i) => [j, vis[i]]))
  const lines = groups(joined, per).map((g) => g.map((j) => back.get(j)!))
  const shown = new Set(vis)
  for (const w of inside) {
    if (shown.has(w)) continue
    const line = lines.findLast((l) => l[0].s <= w.s) ?? lines[0]
    if (line) line.splice(line.findLastIndex((x) => x.s <= w.s) + 1, 0, w)
    else lines.push([w])
  }
  return lines
}
