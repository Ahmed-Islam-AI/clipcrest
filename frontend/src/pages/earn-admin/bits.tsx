import type { ReactNode } from "react"
import { cn } from "cn"

const CHIP: Record<string, string> = {
  live: "bg-brand text-brand-ink", soon: "bg-brand-soft text-brand-deep", draft: "bg-muted text-dim", paused: "bg-warn-soft text-warn",
  ended: "bg-frame text-white", pending: "bg-warn-soft text-warn", approved: "bg-good-soft text-good", rejected: "bg-bad-soft text-bad",
  paid: "bg-frame text-brand", ready: "bg-brand-soft text-brand-deep",
}

/** A campaign's or a clip's status: "Draft", "Coming soon", "Live", "Pending", "Approved", ... */
export function Chip({ s, title, children }: { s: string; title?: string; children?: ReactNode }) {
  return (
    <span title={title} className={cn("inline-flex items-center rounded-full px-2.25 py-0.5 text-xs font-semibold whitespace-nowrap", CHIP[s] ?? CHIP.draft)}>
      {children ?? (s === "soon" ? "Coming soon" : s[0].toUpperCase() + s.slice(1))}
    </span>
  )
}

/** A number with its label. `hi` is the dark one. */
export function Kpi({ label, value, hi }: { label: ReactNode; value: string; hi?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-xl border px-4 py-3.5 min-[640px]:px-4.5 min-[640px]:py-4", hi ? "border-frame bg-frame" : "border-line")}>
      <span className={cn("text-[13px]", hi ? "text-frame-dim" : "text-dim")}>{label}</span>
      <b className={cn("mt-0.5 block truncate text-2xl font-bold tracking-[-0.04em] tabular-nums min-[640px]:text-[28px]", hi ? "text-brand" : "text-foreground")}>{value}</b>
    </div>
  )
}

export const kpis = "grid grid-cols-2 gap-3 min-[900px]:grid-cols-4"
