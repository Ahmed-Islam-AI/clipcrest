import { Loader2Icon } from "lucide-react"
import { Badge } from "@/components/ui/badge"

type Variant = "default" | "brand" | "ok" | "bad" | "warn" | "live"

// Every state the server reports for a video, a clip, a live recording or a scheduled post, and how it looks.
// (studio/jobs.py: queued, running, rendering, done, error. studio/live.py: waiting, recording. Posts: posting, posted, failed.)
const STATES: Record<string, [label: string, variant: Variant, busy?: boolean]> = {
  queued: ["Waiting", "default"],
  running: ["Working", "brand", true],
  rendering: ["Rendering", "brand", true],
  done: ["Ready", "ok"],
  error: ["Failed", "bad"],
  waiting: ["Waiting for live", "warn"],
  live: ["Live", "live"],
  recording: ["Recording", "live"],
  idle: ["Idle", "default"],
  posting: ["Posting now", "warn", true],
  posted: ["Posted", "ok"],
  failed: ["Failed", "bad"],
}

/** A badge for a state string from the server. `label` replaces the words (for example a posting time). */
export function StatusBadge({ state, label, className }: { state: string; label?: string; className?: string }) {
  const [words, variant, busy] = STATES[state] ?? [state, "default"]
  return (
    <Badge variant={variant} className={className}>
      {busy && <Loader2Icon className="animate-spin" aria-hidden />}
      {label ?? words}
    </Badge>
  )
}
