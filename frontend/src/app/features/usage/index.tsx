// AI usage (APP-USE): what the AI was used for, for this user. Loaded each time the page opens (useUsage also
// refreshes the sidebar AI card); it does not refresh itself while open, as before.
import type { ComponentType, ReactNode } from "react"
import { ChartColumnIcon, ClockIcon, ReceiptTextIcon, ScissorsIcon, TriangleAlertIcon, ZapIcon } from "lucide-react"
import { PageBody } from "@/app/shell/bits"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fmtK } from "../../creator"
import { useStatus, useUsage } from "../../sync"
import type { AiBrief } from "../../types"

type Row = [label: string, tokens: number, calls: number]
type UsageData = AiBrief & {
  calls_total: number
  tokens_total: number
  daily: { day: string; tokens: number; calls: number }[]
  by_purpose: Row[]
  by_creator: Row[]
  recent: { t: number; tokens: number; purpose: string; where: string; creator_name: string }[]
}

const calls = (n: number) => `${n} call${n === 1 ? "" : "s"}`
const when = (t: number) => new Date(t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })

export default function Usage() {
  const q = useUsage<UsageData>()
  const admin = !!useStatus()?.user?.is_admin
  const k = q.data
  if (!k) return <PageBody>{q.isError && <p className="text-sm text-dim">{q.error.message}</p>}</PageBody>
  const recent = k.recent ?? []

  return (
    <PageBody className="gap-4">
      {!k.ready && (
        <div className="flex items-start gap-2.5 rounded-lg bg-warn-soft px-3.5 py-3 text-sm text-foreground">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warn" />
          <span>{admin ? "No AI key is set, so clips are picked by loudness only. Add your key under Settings, AI." : "The AI isn't set up on this server yet, so clips are picked by loudness."}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 @min-[700px]/main:grid-cols-3 @min-[1000px]/main:grid-cols-5 @min-[1000px]/main:gap-4">
        <Tile icon={ZapIcon} value={k.ready ? k.provider || "Ready" : "Not set up"} label={k.ready && k.model ? k.model : "AI service"} />
        <Tile icon={ClockIcon} value={(k.today_calls || 0).toLocaleString()} label="AI calls today" />
        <Tile icon={ChartColumnIcon} value={fmtK(k.today_tokens)} label="Tokens today" />
        <Tile icon={ScissorsIcon} value={(k.calls_total || 0).toLocaleString()} label="AI calls in total" />
        <Tile icon={ReceiptTextIcon} value={fmtK(k.tokens_total)} label="Tokens in total" />
      </div>

      <Card title="Tokens per day" sub="Last 30 days. Your AI provider bills you for these directly.">
        <TokenChart daily={k.daily ?? []} />
      </Card>

      <div className="grid gap-4 @min-[900px]/main:grid-cols-2">
        <Card title="What it was used for" sub="By kind of AI work, all time"><Bars rows={k.by_purpose ?? []} /></Card>
        <Card title="By creator" sub="All time"><Bars rows={k.by_creator ?? []} /></Card>
      </div>

      <Card title="Recent AI activity" sub={`The latest ${recent.length} AI calls`}>
        {recent.length ? (
          <Table className="min-w-[560px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {["When", "What", "Creator", "Video"].map((h) => <TableHead key={h} className="text-xs font-medium text-faint">{h}</TableHead>)}
                <TableHead className="text-right text-xs font-medium text-faint">Tokens</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((u, i) => (
                <TableRow key={i}>
                  <TableCell className="text-dim tabular-nums">{when(u.t)}</TableCell>
                  <TableCell>{u.purpose}</TableCell>
                  <TableCell>{u.creator_name || "None"}</TableCell>
                  <TableCell className="max-w-[320px] truncate text-dim">{u.where || ""}</TableCell>
                  <TableCell className="text-right tabular-nums">{(u.tokens || 0).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-sm text-dim">No AI calls yet.</p>
        )}
      </Card>
    </PageBody>
  )
}

function Tile({ icon: Icon, value, label }: { icon: ComponentType<{ className?: string }>; value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-line bg-background px-4.5 py-4">
      <span className="mb-3.5 grid size-8 place-items-center rounded-md bg-brand-soft text-brand-deep"><Icon className="size-[18px]" /></span>
      <b className="truncate text-[26px] leading-[1.1] font-semibold tracking-[-0.03em] text-brand-ink tabular-nums">{value}</b>
      <span className="mt-0.5 truncate text-[13px] text-dim">{label}</span>
    </div>
  )
}

function Card({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-lg border border-line bg-background p-5">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="text-[13px] text-dim">{sub}</p>
      </div>
      {children}
    </section>
  )
}

/** "label ... N tokens · M calls" with a bar for its share (APP-USE-05). */
function Bars({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="text-sm text-dim">Nothing yet.</p>
  const total = rows.reduce((a, r) => a + r[1], 0) || 1
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map(([label, tokens, n]) => (
        <li key={label} className="flex flex-col gap-1.5">
          <div className="flex justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate font-medium text-foreground">{label}</span>
            <span className="shrink-0 text-dim tabular-nums">{fmtK(tokens)} tokens · {calls(n)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <i className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (tokens / total) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** 30 bars of tokens per day, every fifth day labelled, ending with "Today" (APP-USE-04). */
function TokenChart({ daily }: { daily: UsageData["daily"] }) {
  const W = 1000, H = 220, pl = 64, pb = 26, pt = 10, n = daily.length || 1, ch = H - pt - pb
  const top = Math.max(...daily.map((d) => d.tokens), 1) * 1.15, cw = (W - pl) / n, bw = Math.min(14, cw - 6)
  const y = (v: number) => pt + ch * (1 - v / top)
  const day = (d: string) => new Date(d + "T12:00").toLocaleDateString([], { day: "numeric", month: "short" })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="AI tokens used per day, last 30 days" className="block h-auto w-full text-[11px] [&_text]:fill-faint">
      {[0, 1, 2, 3].map((i) => {
        const v = (top * i) / 3
        return (
          <g key={i}>
            <line x1={pl} x2={W} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
            <text x={pl - 8} y={y(v) + 4} textAnchor="end">{fmtK(Math.round(v))}</text>
          </g>
        )
      })}
      {daily.map((d, i) => {
        const cx = pl + i * cw + cw / 2, lab = day(d.day)
        return (
          <g key={d.day}>
            <g>
              <title>{`${lab}: ${d.tokens.toLocaleString()} tokens in ${calls(d.calls)}`}</title>
              <rect x={cx - bw / 2} y={y(d.tokens)} width={bw} height={Math.max(0, (ch * d.tokens) / top)} rx={3} className="fill-brand" />
            </g>
            {(daily.length - 1 - i) % 5 === 0 && <text x={cx} y={H - 6} textAnchor="middle">{i === daily.length - 1 ? "Today" : lab}</text>}
          </g>
        )
      })}
      {daily.every((d) => !d.tokens) && (
        <text x={(W + pl) / 2} y={pt + ch / 2} textAnchor="middle" className="fill-dim! text-[13px]">No AI used in the last 30 days</text>
      )}
    </svg>
  )
}
