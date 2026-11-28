import type { ReactNode } from "react"
import { ScissorsIcon, SquareIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { send } from "@/app/api"
import { refreshSync } from "@/app/sync"
import { toast } from "@/app/toast"
import { ClipGrid } from "./ClipCard"
import { attempt, fmt, stopRecording, type VJob } from "./model"
import { Picker } from "./Picker"

const EVERY = [1, 2, 3, 5, 10]

/** Bars for the last minute of a meter, scaled between `lo` and `hi`. */
function Spark({ vals, lo, hi, dim }: { vals: number[]; lo: number; hi: number; dim?: boolean }) {
  return (
    <div aria-hidden className="flex h-10 items-end gap-px">
      {vals.map((v, i) => (
        <i key={i} className={dim ? "flex-1 rounded-t-[2px] bg-brand-line" : "flex-1 rounded-t-[2px] bg-brand"} style={{ height: Math.max(4, Math.min(100, ((v - lo) / (hi - lo)) * 100)) + "%" }} />
      ))}
    </div>
  )
}

function Stat({ value, children }: { value: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-muted px-3 py-2.5">
      <b className="text-lg font-bold text-foreground tabular-nums">{value}</b>
      <span className="text-xs text-dim">{children}</span>
    </div>
  )
}

function Meter({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-line p-3">
      <h4 className="text-xs font-semibold text-dim">{title}</h4>
      {children}
    </div>
  )
}

/**
 * A recording in progress (APP-LIVE-09..14): clip the last seconds, stop, how often the AI checks, the numbers,
 * the meters, and the clips made so far (newest first). On All videos it sits in the list; on a creator's Clips tab
 * the creator page draws it above the composer.
 */
export function LiveCard({ job: j }: { job: VJob }) {
  const L = j.live ?? { elapsed: 0, lines: [], level: [], chat: null, checks: 0, buffer_sec: 0, pending_clips: 0 }
  const every = EVERY.includes(Number(L.every_min)) ? Number(L.every_min) : 3
  const clipNow = (s: number) =>
    attempt(async () => {
      await send(`/api/live/${encodeURIComponent(j.id)}/clip`, { seconds: s })
      toast(`Clipping the last ${s} seconds…`, "ok")
    })
  const stop = () => attempt(() => stopRecording(j.id))
  const setEvery = (v: string) =>
    attempt(async () => {
      if (!j.creator) return toast("This recording isn't filed under a creator.", "bad")
      await send(`/api/creators/${encodeURIComponent(j.creator)}`, { ai_every_min: Number(v) }, "PUT")
      toast(`AI checks every ${v} min`, "ok")
      await refreshSync()
    })

  return (
    <section aria-labelledby={"job-" + j.id} className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-xl border border-live/30 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Badge variant="live">Live</Badge>
            <h3 id={"job-" + j.id} className="mt-2 text-[15px] font-semibold break-words text-foreground">{j.title || j.source?.name}</h3>
            <p className="mt-0.5 text-[13px] text-dim">{j.uploader}{j.uploader ? " · " : ""}{j.stage}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => clipNow(30)}><ScissorsIcon />Clip last 30s</Button>
            <Button onClick={() => clipNow(60)}>Last 60s</Button>
            <Button variant="danger" onClick={stop}><SquareIcon />Stop</Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 @min-[640px]/main:grid-cols-3 @min-[1000px]/main:grid-cols-6">
          <Stat value={fmt(L.elapsed)}>Recorded</Stat>
          <Stat value={Math.round(L.buffer_sec / 60) + " min"}>Kept in buffer</Stat>
          <div className="flex min-w-0 flex-col items-start gap-0.5 rounded-lg bg-muted px-1.5 py-1.5">
            <Picker
              label="How often the AI checks"
              value={String(every)}
              items={EVERY.map((m) => ({ value: String(m), label: m + " min" }))}
              onChange={setEvery}
              chip="h-8 px-1.5 text-lg font-bold text-foreground"
            />
            <span className="px-1.5 text-xs text-dim">AI checks every</span>
          </div>
          <Stat value={L.checks}>AI calls{L.skipped ? ` · ${L.skipped} skipped` : ""}{L.rejected ? ` · ${L.rejected} turned down` : ""}</Stat>
          <Stat value={j.clips.length}>Clips so far</Stat>
          {!!L.pending_clips && <Stat value={L.pending_clips}>Hand clip being prepared</Stat>}
        </div>

        <div className="grid grid-cols-1 gap-2 @min-[640px]/main:grid-cols-2">
          <Meter title="Loudness, last minute"><Spark vals={L.level} lo={-55} hi={-8} /></Meter>
          {L.chat && <Meter title="Chat messages per second"><Spark vals={L.chat} lo={0} hi={Math.max(4, ...L.chat)} dim /></Meter>}
          <Meter title="Latest AI decisions">
            <div className="flex flex-col gap-1 text-[13px] text-foreground">
              {L.verdicts?.length ? (
                L.verdicts.slice(0, 4).map((v, i) => (
                  <div key={i}>
                    {fmt(v.t)} · {v.transcript != null ? "words " + v.transcript : ""}{v.reaction != null ? " · reaction " + v.reaction : ""} · <span className="text-dim">{v.result}</span>
                  </div>
                ))
              ) : (
                <div className="text-dim">First check soon…</div>
              )}
            </div>
          </Meter>
          <Meter title="What was just said">
            <div className="flex flex-col gap-1 text-[13px] text-dim">{L.lines.length ? L.lines.map((t, i) => <div key={i}>{t}</div>) : <div>Listening…</div>}</div>
          </Meter>
        </div>
        {j.error && <div role="alert" className="rounded-lg bg-bad-soft px-3.5 py-2.5 text-[13px] text-bad">{j.error}</div>}
      </div>
      <ClipGrid job={j} reverse />
    </section>
  )
}
