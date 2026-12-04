import { useMemo, useState } from "react"
import { cn } from "cn"
import { EyeOffIcon, HighlighterIcon, RotateCcwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { captionLines, cutAt, editCap, stamp, type CapEdit, type CapWord, type Cut, type Edit, type Span } from "./time"

/** Changing the state: `change` is one undo step; `grab`, `live` and `drop` make a run of changes (typing) one step. */
export type Changer = { change: (f: (e: Edit) => Edit) => void; grab: () => void; live: (f: (e: Edit) => Edit) => void; drop: () => void }

/**
 * The Captions tab: every caption line of the clip as it will appear, grouped as the render groups them. Choose a
 * word to change its text, highlight it or hide it. Changes are saved by the word's start time, so they stay with
 * the word when the start or end moves.
 */
export function CaptionsPanel({ words, span, cuts, per, exact, on, seek, edits }: {
  words: CapWord[]; span: Span; cuts: Cut[]; per: number; exact?: boolean; on: boolean; seek: (t: number) => void; edits: Changer
}) {
  const [open, setOpen] = useState<string | null>(null) // the key of the word being changed
  const lines = useMemo(() => captionLines(words, span, cuts, per), [words, span, cuts, per])
  const any = words.some((w) => w.edited)
  const fix = (w: CapWord, patch: CapEdit) => (e: Edit) => ({ ...e, caps: editCap(e.caps, w, patch) })
  const toggle = "aria-pressed:border-brand-line aria-pressed:bg-brand-soft aria-pressed:text-brand-deep"

  return (
    <div className="flex flex-col gap-3">
      {!on && <p className="rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">Captions are off for this clip. Turn on Generate captions under Look and text to show them.</p>}
      {exact === false && <p className="text-xs text-faint">These are the words as they were heard. The AI may tidy them when the clip is made; your changes still apply.</p>}
      <p className="text-xs text-faint">
        Choose a word to change it, highlight it or hide it. Choose a time to watch that line.{" "}
        <span className="underline decoration-dotted underline-offset-2">Underlined</span>: changed. <s>Crossed out</s>: hidden.{" "}
        <span className="rounded-sm bg-brand-soft px-0.5 text-brand-deep">Coloured</span>: highlighted. <i>Grey</i>: in a part
        that is cut out.
      </p>
      <Button type="button" size="sm" variant="ghost" disabled={!any} onClick={() => edits.change((e) => ({ ...e, caps: {} }))} className="self-start">
        <RotateCcwIcon />Undo all caption changes
      </Button>
      {!lines.length && <p className="text-[13px] text-dim">There are no words in this part of the video yet.</p>}
      <ol aria-label="Caption lines" className="flex max-h-[min(60vh,560px)] flex-col gap-1 overflow-y-auto overscroll-contain">
        {lines.map((line) => {
          const w = line.find((x) => x.key === open)
          return (
            <li key={line[0].s} className="rounded-md border border-line p-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  aria-label={`Go to ${stamp(line[0].s)}`}
                  onClick={() => seek(line[0].s)}
                  className="h-8 cursor-pointer rounded px-1.5 text-[11px] text-faint tabular-nums transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {stamp(line[0].s)}
                </button>
                {line.map((x) => {
                  const cut = !!cutAt(x.s, span, cuts)
                  const marks = [cut && "cut out", x.w !== x.orig && "changed", x.hide && "hidden", x.hl && "highlighted"].filter(Boolean)
                  return (
                    <button
                      key={x.s}
                      type="button"
                      aria-pressed={open === x.key}
                      aria-label={(x.w || x.orig) + (marks.length ? ` (${marks.join(", ")})` : "")}
                      onClick={() => {
                        setOpen(open === x.key ? null : x.key)
                        seek(x.s)
                      }}
                      className={cn(
                        "h-8 max-w-full cursor-pointer truncate rounded px-1.5 text-[13px] font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring aria-pressed:outline-2 aria-pressed:outline-brand-deep",
                        x.hl ? "bg-brand-soft text-brand-deep hover:bg-brand-line" : "text-foreground hover:bg-muted",
                        x.hide && "text-faint line-through",
                        cut && "bg-transparent text-faint italic",
                        x.w !== x.orig && "underline decoration-dotted underline-offset-2",
                      )}
                    >
                      {x.w || x.orig}
                    </button>
                  )
                })}
              </div>
              {w && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-md bg-muted p-2">
                  <input
                    aria-label="Word text"
                    maxLength={40}
                    value={w.w}
                    onFocus={edits.grab}
                    onChange={(e) => edits.live(fix(w, { w: e.target.value }))}
                    onBlur={edits.drop}
                    className="h-8 min-w-0 flex-1 basis-28 rounded-md border border-line-2 bg-background px-2.5 text-sm text-foreground outline-none transition-colors focus-visible:border-brand-deep focus-visible:outline-2 focus-visible:outline-ring"
                  />
                  <Button type="button" size="sm" aria-pressed={w.hl} className={toggle} onClick={() => edits.change(fix(w, { hl: !w.hl }))}>
                    <HighlighterIcon />Highlight
                  </Button>
                  <Button type="button" size="sm" aria-pressed={w.hide} className={toggle} onClick={() => edits.change(fix(w, { hide: !w.hide }))}>
                    <EyeOffIcon />Hide
                  </Button>
                  {w.edited && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => edits.change(fix(w, { w: w.orig, hl: w.aiHl, hide: false }))}>
                      Undo this word
                    </Button>
                  )}
                  {w.orig !== w.w && <span className="w-full text-xs text-faint">Heard as “{w.orig}”</span>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
