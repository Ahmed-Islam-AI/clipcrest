import type { ReactNode } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { cn } from "cn"
import { Label } from "@/components/ui/label"

// Pieces every Settings section shares.

/** One part of a section: a heading, a line of help, then its content (the old page's `.set-sec`). */
export function Sec({ title, help, danger, children }: { title: string; help?: ReactNode; danger?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col border-b border-line pb-7 last:border-b-0 last:pb-0 [&+&]:pt-7">
      <h2 className={cn("text-[17px] font-semibold tracking-[-0.01em]", danger ? "text-bad" : "text-brand-ink")}>{title}</h2>
      {help ? <p className="mt-1 mb-4 text-sm text-dim">{help}</p> : <div className="mb-4" />}
      {children}
    </section>
  )
}

/** A label tied to its input, the input, and a hint under it that the input points to (aria-describedby). */
export function Field({ id, label, hint, className, children }: { id: string; label: ReactNode; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p id={id + "-hint"} className="text-xs text-dim [&_a]:font-medium [&_a]:text-brand-deep [&_a]:underline-offset-4 [&_a:hover]:underline">{hint}</p>}
    </div>
  )
}

/** "Loading…" while a section's data loads, the error in its place when it fails (APP-SET-03), then the section. */
export function Loaded<T>({ q, children }: { q: UseQueryResult<T>; children: (d: T) => ReactNode }) {
  if (q.data !== undefined) return children(q.data)
  return <p className="py-6 text-sm text-dim">{q.isError ? q.error.message : "Loading…"}</p>
}

/** The old page's `.note`: an icon and a sentence on a soft background. */
export function Note({ icon, children, tone = "warn" }: { icon: ReactNode; children: ReactNode; tone?: "warn" | "bad" }) {
  return (
    <div className={cn("mb-4 flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0", tone === "bad" ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn")}>
      {icon}
      <div className="min-w-0 text-foreground">{children}</div>
    </div>
  )
}
