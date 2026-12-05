// Review clips (EADM-SUBM, EADM-BULK): the queue, one clip's views and decision, and the same for many at once.
import { useState, type ReactNode } from "react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Empty, Segment } from "../admin/frame"
import { errText, field, say, send } from "../admin/lib"
import { ago, date, inr, num, PLAT, safeUrl, waLink } from "./format"
import { Chip } from "./bits"
import type { Campaign, Queue, Submission, SubStatus } from "./types"

export type QStatus = SubStatus | "all"
export type QFilter = { status: QStatus; camp: string; q: string }

const tell = (m: string, k: "" | "ok" | "bad" = "") => say(m, k, true)
const REJECT = "Doesn't follow the campaign rules."

/** The cross-check chips: who owns the account, when it was posted, the required tag, and the video's title. */
function Checks({ c }: { c: Submission["checks"] }) {
  const one = (v: boolean | null | undefined, y: string, n: string, q: string, tip = "") =>
    v === true ? <span title={tip} className="bg-good-soft text-good">✓ {y}</span>
      : v === false ? <span title={tip} className="bg-bad-soft text-bad">✕ {n}</span>
        : q ? <span title={tip} className="bg-muted text-dim">? {q}</span> : null
  return (
    <>
      <div className="flex flex-wrap gap-1 [&>span]:cursor-help [&>span]:rounded-md [&>span]:px-1.5 [&>span]:py-0.5 [&>span]:text-[11px] [&>span]:font-semibold">
        {one(c.owner, "Owner", "Owner", "Owner", c.owner_detail)}
        {one(c.after_start, "On time", "Early", "")}
        {one(c.tag, "Tag", "No tag", "")}
      </div>
      {c.title && <div title={c.title} className="max-w-[220px] truncate text-xs text-faint">{c.title}</div>}
    </>
  )
}

/** Opening the tab starts with nothing selected; so does each status (EADM-BULK-06). */
export function Review({ queue, camps, filt, setFilt, reload, reloadQueue }: {
  queue: Queue | null; camps: Campaign[]; filt: QFilter
  setFilt: (f: Partial<QFilter>) => void // status or campaign: the queue loads again; search: after a pause
  reload: () => Promise<unknown>; reloadQueue: () => Promise<unknown>
}) {
  const [sel, setSel] = useState<Set<number>>(() => new Set())
  const [typed] = useState(() => new Map<number, string>()) // views typed into the rows, by clip, until saved
  if (!queue) return <p className="text-dim">Loading…</p>
  const pending = queue.items.filter((s) => s.status === "pending")
  // Only clips on screen can be selected: a new filter or search drops the others (Q-79).
  const chosen = pending.filter((s) => sel.has(s.id)).map((s) => s.id)
  const all = pending.length > 0 && chosen.length === pending.length
  const viewsOf = (s: Submission) => typed.get(s.id) ?? String(s.views)

  const run = (fn: () => Promise<void>) => () => void fn().catch((e) => tell(errText(e), "bad"))

  async function saveViews(s: Submission, v: string) {
    if (v === String(s.views)) return
    try {
      await send(`/api/admin/earn/submissions/${s.id}/views`, { views: v })
      typed.delete(s.id)
      tell("Views saved.")
      await reloadQueue()
    } catch (e) {
      tell(errText(e), "bad")
    }
  }

  const decide = (s: Submission, action: "approve" | "reject" | "reopen") => run(async () => {
    let note = ""
    if (action === "reject") {
      const why = prompt("Why isn't it approved? The clipper sees this.", REJECT)
      if (why === null) return
      note = why
    }
    const r = await send<Submission>(`/api/admin/earn/submissions/${s.id}`, action === "approve" ? { action, note, views: viewsOf(s) } : { action, note })
    tell(action === "approve" ? `Approved: ${inr(r.amount)}` : action === "reject" ? "Rejected." : "Back in review.", action === "approve" ? "ok" : "")
    typed.delete(s.id)
    const next = new Set(sel)
    next.delete(s.id)
    setSel(next)
    await reload()
  })

  // Approve or reject every selected clip. Views typed into those rows are saved first, for approving (Q-80).
  const bulk = (action: "approve" | "reject") => run(async () => {
    let note = ""
    if (action === "reject") {
      const why = prompt("Reason shown to the clippers:", REJECT)
      if (why === null) return
      note = why
    }
    if (action === "approve") {
      for (const s of pending) {
        if (chosen.includes(s.id) && viewsOf(s) !== String(s.views)) await send(`/api/admin/earn/submissions/${s.id}/views`, { views: viewsOf(s) })
      }
    }
    const r = await send<{ done: number; problems: string[] }>("/api/admin/earn/submissions/bulk", { ids: chosen, action, note })
    const more = r.problems.length > 1 ? ` (and ${r.problems.length - 1} more)` : "" // Q-81: the others were not mentioned
    tell(`${r.done} done${r.problems.length ? ". " + r.problems[0] + more : ""}`, r.problems.length ? "bad" : "ok")
    typed.clear()
    setSel(new Set())
    await reload()
  })

  const pick = (id: number, on: boolean) => {
    const next = new Set(sel)
    if (on) next.add(id)
    else next.delete(id)
    setSel(next)
  }
  const pickAll = () => setSel(all ? new Set() : new Set(pending.map((s) => s.id))) // Q-78: it can untick too
  const c = queue.counts
  const small = "block text-xs text-faint"

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Segment<QStatus>
          label="Status"
          value={filt.status}
          onChange={(k) => {
            setSel(new Set())
            setFilt({ status: k })
          }}
          options={(["pending", "approved", "paid", "rejected", "all"] as const).map((k) => ({
            k,
            label: (
              <>
                {k[0].toUpperCase() + k.slice(1)}
                {k !== "all" && <span className="ml-1 text-[11px] opacity-75">{c[k]}</span>}
              </>
            ),
          }))}
        />
        <select aria-label="Campaign" value={filt.camp} onChange={(e) => setFilt({ camp: e.target.value })} className={cn(field, "w-auto max-w-[260px]")}>
          <option value="">All campaigns</option>
          {camps.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
        <input type="search" aria-label="Search clips" placeholder="Search clipper or link" defaultValue={filt.q} onChange={(e) => setFilt({ q: e.target.value })} className={cn(field, "min-w-[220px] flex-1 min-[700px]:max-w-[320px]")} />
      </div>

      {queue.items.length ? (
        <div className="rounded-lg border border-line">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-8">
                  <input type="checkbox" aria-label="Select every clip waiting for review" checked={all} disabled={!pending.length} onChange={pickAll}
                    ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && !all }} className="size-4 cursor-pointer accent-brand-deep" />
                </TableHead>
                {["Clipper", "Clip", "Cross-check", "Views", "Earns", "Proof", "Status", ""].map((h, i) => <TableHead key={i} className="text-xs font-medium text-faint">{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {queue.items.map((s) => (
                <TableRow key={s.id} className="align-top [&>td]:py-3">
                  <TableCell>
                    {s.status === "pending" && (
                      <input type="checkbox" aria-label={`Select clip ${s.id}`} checked={sel.has(s.id)} onChange={(e) => pick(s.id, e.target.checked)} className="size-4 cursor-pointer accent-brand-deep" />
                    )}
                  </TableCell>
                  <TableCell>
                    <b className="block font-semibold">{s.clipper.name || s.clipper.email.split("@")[0]}</b>
                    <small className={small}>{s.clipper.email}</small>
                    <small className={small}>
                      {s.clipper.handle} · {s.clipper.whatsapp ? <a href={waLink(s.clipper.whatsapp)} target="_blank" rel="noopener" className="underline-offset-2 hover:text-brand-deep hover:underline">{s.clipper.whatsapp}</a> : "no WhatsApp"}
                    </small>
                  </TableCell>
                  <TableCell className="max-w-[260px]">
                    <a href={safeUrl(s.url)} target="_blank" rel="noopener" className="block truncate font-medium transition-colors hover:text-brand-deep">
                      {PLAT[s.platform] ?? s.platform} ↗ {s.url.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                    <small className={cn(small, "whitespace-normal")}>{s.campaign} · sent {ago(s.submitted_at)}{s.posted_at ? " · posted " + date(s.posted_at) : ""}</small>
                    {s.note && <small className="block text-xs whitespace-normal text-dim">“{s.note}”</small>}
                  </TableCell>
                  <TableCell><Checks c={s.checks} /></TableCell>
                  <TableCell>
                    {s.status === "pending" ? (
                      <input
                        key={s.id + ":" + s.views}
                        type="number"
                        min={0}
                        aria-label={`Views of clip ${s.id}`}
                        defaultValue={s.views}
                        onChange={(e) => typed.set(s.id, e.target.value)}
                        onBlur={(e) => void saveViews(s, e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                        className={cn(field, "h-7.5 w-24 px-2 text-right tabular-nums")}
                      />
                    ) : (
                      <span className="font-semibold tabular-nums">{num(s.views)}</span>
                    )}
                    <div className="text-[11px] text-faint">{s.views_source === "api" ? "from YouTube " + ago(s.views_at) : s.views_source === "manual" ? "typed in" : "not counted yet"}</div>
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">{s.status === "approved" || s.status === "paid" ? inr(s.amount) : "~" + inr(s.estimate)}</TableCell>
                  <TableCell>
                    {s.has_proof ? (
                      <a href={`/api/earn/proof/${s.id}`} target="_blank" rel="noopener" className="block w-fit rounded-md outline-none focus-visible:outline-2 focus-visible:outline-ring">
                        <img src={`/api/earn/proof/${s.id}`} alt="proof" loading="lazy" className="block size-11 rounded-md border border-line object-cover" />
                      </a>
                    ) : (
                      <span className="text-xs text-faint">{s.platform === "youtube" ? "not needed" : "none yet"}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {s.status === "pending" ? (s.ready ? <Chip s="ready">Ready</Chip> : <Chip s="pending" title={`Views are counted ${date(s.ready_at)}`}>Holding</Chip>) : <Chip s={s.status} />}
                    {s.review_note && <div className="max-w-[160px] text-[11px] whitespace-normal text-faint">{s.review_note}</div>}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      {s.status === "pending" ? (
                        <>
                          <Small className="border-good bg-good text-white hover:border-good/85 hover:bg-good/85" onClick={decide(s, "approve")}>Approve</Small>
                          <Small className="text-bad hover:bg-bad-soft" onClick={decide(s, "reject")}>Reject</Small>
                        </>
                      ) : s.status !== "paid" ? (
                        <Small onClick={decide(s, "reopen")}>Back to review</Small>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Empty title="Nothing here">{filt.status === "pending" ? "No clips are waiting for review." : "No clips match."}</Empty>
      )}

      {chosen.length > 0 && (
        <div role="toolbar" aria-label="Selected clips" className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2.5 rounded-lg bg-frame py-2.5 pr-3 pl-4 text-frame-text">
          <b>{chosen.length} selected</b>
          <span className="text-[13px] text-frame-dim">Approves with the views shown in each row</span>
          <span className="flex-1" />
          <Button className="border-good bg-good text-white hover:border-good/85 hover:bg-good/85" onClick={bulk("approve")}>Approve selected</Button>
          <Button onClick={bulk("reject")}>Reject selected</Button>
          <Button onClick={() => setSel(new Set())}>Clear</Button>
        </div>
      )}
    </>
  )
}

function Small({ children, className, onClick }: { children: ReactNode; className?: string; onClick: () => void }) {
  return <Button size="sm" className={cn("h-7 rounded-md px-2.5 text-xs", className)} onClick={onClick}>{children}</Button>
}
