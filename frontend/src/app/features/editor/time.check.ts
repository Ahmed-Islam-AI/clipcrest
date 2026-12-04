// A quick self-check of time.ts, the sums behind the clip editor. Run it from frontend/:
//   node src/app/features/editor/time.check.ts
// It prints "time.ts: all good" or stops at the first wrong answer. Not part of the page.
import {
  addCut, applyEdits, editCap, captionAt, captionLines, commit, cutAt, cutsIn, groups, joinWords, keptLen, matchEdits, moveEdge, pieces, putBack,
  redo, removePiece, setKey, sideOf, snap, split, stamp, tickStep, toJoined, toVideo, undo, wordWindow, xAt, type Edit, type History,
} from "./time.ts"

function eq(got: unknown, want: unknown) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`)
}

const L = { lo: 0, hi: 100, min: 3, max: 60 }
// edges stay inside the video and the length limits
eq(moveEdge({ start: 10, end: 40 }, "start", -5, L), { start: 0, end: 40 })
eq(moveEdge({ start: 10, end: 40 }, "start", 39, L), { start: 37, end: 40 })          // at least 3 s
eq(moveEdge({ start: 50, end: 80 }, "end", 200, L), { start: 50, end: 100 })          // not past the end
eq(moveEdge({ start: 10, end: 40 }, "end", 95, L), { start: 10, end: 70 })            // at most 60 s
eq(moveEdge({ start: 10, end: 40 }, "end", 12.345, L), { start: 10, end: 13 })
eq(moveEdge({ start: 10, end: 40 }, "start", 12.345, L), { start: 12.35, end: 40 })

// snapping to word edges, and which edge a word click moves
const words = [{ w: "hello", s: 10, e: 10.4 }, { w: "there", s: 10.5, e: 11 }, { w: "friend.", s: 11.1, e: 11.6 }, { w: "Next", s: 13, e: 13.3 }]
eq(snap(10.45, words, "start", 0.2), 10.5)
eq(snap(10.45, words, "end", 0.2), 10.4)
eq(snap(12, words, "start", 0.2), 12)
eq([sideOf(words[0], { start: 9, end: 30 }), sideOf(words[3], { start: 0, end: 20 })], ["start", "end"])

// undo and redo
let h: History = { past: [], now: { start: 1, end: 5 }, future: [] }
h = commit(h, { start: 2, end: 5 })
h = commit(h, { start: 2, end: 9 })
eq(undo(h).now, { start: 2, end: 5 })
eq(undo(undo(h)).now, { start: 1, end: 5 })
eq(redo(undo(undo(h))).now, { start: 2, end: 5 })
eq(commit(undo(h), { start: 3, end: 5 }).future, [])                                    // a new change drops redo
eq(commit(h, { start: 2, end: 9 }).past.length, 2)                                     // no change: nothing to undo
eq(undo({ past: [], now: { start: 1, end: 2 }, future: [] }).now, { start: 1, end: 2 })

// captions: groups split at 16 letters, after a full stop and at pauses, and the word being said
eq(groups(words, 3).map((g) => g.map((w) => w.w)), [["hello", "there"], ["friend."], ["Next"]])
eq(captionAt(words, { start: 9, end: 20 }, 10.6, 3)?.on, 1)
eq(captionAt(words, { start: 9, end: 20 }, 13.1, 3)?.words.map((w) => w.w), ["Next"])
eq(captionAt(words, { start: 9, end: 20 }, 30, 3), null)

// times and the ruler
eq([stamp(62.34), stamp(3725), stamp(0.06)], ["1:02.3", "1:02:05.0", "0:00.1"])
eq([tickStep(100), tickStep(1), tickStep(0.001)], [1, 120, 7200])
eq([wordWindow(100, 3600), wordWindow(2000, 3600), wordWindow(3590, 3600), wordWindow(30, 200)], [
  { from: 0, to: 900 }, { from: 1500, to: 2400 }, { from: 2700, to: 3600 }, { from: 0, to: 200 }])

// cutting out the middle: split, remove a piece, put it back; the cuts follow from the pieces
const clip: Edit = { start: 10, end: 40, splits: [], cuts: [], frame: [], caps: {} }
eq(split(clip, 10.1), null)                                                             // too near the start
eq(split(clip, 45), null)                                                               // not in the clip
let e = split(split(clip, 20)!, 25)!
eq(split(e, 25.1), null)                                                                // too near another split
eq(pieces(e, e.splits, e.cuts), [{ a: 10, b: 20, removed: false }, { a: 20, b: 25, removed: false }, { a: 25, b: 40, removed: false }])
e = removePiece(e, 20, 25)
eq(e.cuts, [[20, 25]])
eq(pieces(e, e.splits, e.cuts).map((p) => p.removed), [false, true, false])
eq(keptLen(e, e.cuts), 25)
eq(removePiece(e, 10, 20).start, 25)                                                    // the first piece moves the start past the cut
eq(removePiece(e, 25, 40).end, 20)                                                      // the last piece moves the end
eq(removePiece({ ...e, splits: [], cuts: [] }, 10, 40), { ...e, splits: [], cuts: [] })  // never the whole clip
eq(addCut([[20, 25]], 25, 30), [[20, 30]])                                              // cuts that touch join
eq(addCut([[30, 32]], 20, 25), [[20, 25], [30, 32]])
eq(putBack([[20, 30]], 22, 25), [[20, 22], [25, 30]])
eq(putBack([[20, 25]], 20, 25), [])
// the cuts that count: strictly inside, at least 0.2 s; moving an end past a cut drops it (it comes back with undo)
eq(cutsIn([[20, 25], [5, 12], [30, 30.1], [38, 41]], { start: 10, end: 40 }), [[20, 25]])
eq(keptLen({ start: 10, end: 22 }, [[20, 25]]), 12)

// the video's clock and the finished clip's clock
const S = { start: 10, end: 40 }, C: [number, number][] = [[20, 25], [30, 32]]
eq([toJoined(10, S, C), toJoined(20, S, C), toJoined(22, S, C), toJoined(26, S, C), toJoined(35, S, C), toJoined(41, S, C)], [0, 10, 10, 11, 18, 24])
eq([toVideo(0, S, C), toVideo(10, S, C), toVideo(11, S, C), toVideo(13, S, C), toVideo(18, S, C)], [10, 25, 26, 28, 35])
eq([cutAt(21, S, C), cutAt(25, S, C)], [[20, 25], null])

// where the picture sits: in a straight line between keyframes, held before the first and after the last
const F = [{ t: 10, x: 0.2 }, { t: 20, x: 0.8 }]
eq([xAt([], 5), xAt(F, 0), xAt(F, 15), xAt(F, 20), xAt(F, 99)], [0.5, 0.2, 0.5, 0.8, 0.8])
eq(Math.round(xAt(F, 12.5) * 1000) / 1000, 0.35)
eq(setKey(F, 20.03, 0.4), [{ t: 10, x: 0.2 }, { t: 20.03, x: 0.4 }])                  // near one: changes it
eq(setKey(F, 15, 2), [{ t: 10, x: 0.2 }, { t: 15, x: 1 }, { t: 20, x: 0.8 }])          // else adds one, kept in 0..1

// caption changes: matched to the word starting nearest, within 0.25 s, so they survive moving the start or end
const cw = [{ w: "one", s: 10, e: 10.2 }, { w: "two", s: 10.2, e: 10.4 }, { w: "three", s: 11, e: 11.3, hl: true }]
eq([...matchEdits(cw, { "10.00": { hide: true } })], [[0, "10.00"]])                    // not "two", 0.2 s away
eq([...matchEdits(cw, { "10.25": { w: "2" }, "11.30": {}, "12.00": {} })], [[1, "10.25"]]) // 11.30 is 0.3 s away: unused
const ed = applyEdits(cw, { "10.00": { w: "ONE!" }, "10.20": { hide: true }, "11.00": { hl: false } })
eq(ed.map((w) => [w.w, w.hide, w.hl, w.edited]), [["ONE!", false, false, true], ["two", true, false, true], ["three", false, false, true]])
eq(joinWords(ed, { start: 9, end: 20 }, []).map((w) => w.w), ["ONE!", "three"])         // hidden words are not shown
eq(joinWords(applyEdits(cw, {}), { start: 9, end: 20 }, [[10.1, 10.9]]).map((w) => [w.w, Math.round(w.s * 100) / 100]), [["one", 1], ["three", 1.2]])
eq(editCap({}, ed[2], { hl: true }), {})                                                // three's own highlight: nothing to save
eq(editCap({ "10.20": { hide: true } }, ed[1], { hide: false }), {})                    // shown again: the entry goes
eq(editCap({}, applyEdits(cw, {})[1], { w: "TWO" }), { "10.20": { w: "TWO" } })          // saved under the word's start
eq(editCap({ "10.22": { hl: true } }, applyEdits(cw, { "10.22": { hl: true } })[1], { w: "2" }), { "10.22": { hl: true, w: "2" } }) // its matched key
eq(captionLines(ed, { start: 9, end: 20 }, [], 3).map((l) => l.map((w) => w.w)), [["ONE!", "two"], ["three"]])
eq(captionLines(applyEdits(cw, {}), { start: 9, end: 20 }, [[10.1, 10.9]], 3).map((l) => l.map((w) => w.w)), [["one", "two", "three"]]) // "two" is cut: listed, not grouped

console.log("time.ts: all good")
