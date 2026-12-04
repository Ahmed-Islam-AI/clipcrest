import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import type { VClip } from "./model"

/** The score and the AI's reason for picking a clip, so people can see why it was chosen (APP-CLIP-03, APP-EDIT-14). */
export function WhyClip({ c, className }: { c: VClip; className?: string }) {
  const s = c.score ?? 0
  const badge = c.judges ? `Words ${c.judges.words}${c.judges.reaction ? " · Reaction " + c.judges.reaction : ""}` : s ? "Score " + s : "Clipped by hand"
  return (
    <div className={className}>
      <Badge variant={s >= 80 ? "brand" : "default"} className={cn(s >= 60 && s < 80 && "bg-brand-line text-brand-ink")}>{badge}</Badge>
      {c.reason && <p className="mt-2 text-[13px] text-dim">{c.reason}</p>}
    </div>
  )
}

/** The AI's other ideas for a hook or title: one click uses it (APP-CLIP-10, APP-EDIT-15). Nothing when there is no choice. */
export function Ideas({ label, options, value, pick }: { label: string; options?: string[]; value: string; pick: (v: string) => void }) {
  if (!options || options.length < 2) return null
  return (
    <div role="group" aria-label={label} className="-mt-1.5 flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-faint">AI ideas:</span>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => pick(o)}
          className={cn(
            "rounded-full border px-2.5 py-0.5 text-left text-xs transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring",
            o === value ? "border-brand-deep bg-brand-soft text-brand-ink" : "border-line-2 text-dim hover:bg-muted hover:text-foreground",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  )
}
