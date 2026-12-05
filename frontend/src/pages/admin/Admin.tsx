// The admin dashboard (/admin, /admin/users, /admin/feedback, /admin/activity): totals and charts for the whole
// server, every account (disable, enable, delete), the feedback inbox and the log of admin actions.
// docs/FEATURES.md section 14 (ADM-*). Numbers and dates follow the browser's language (Q-98).
import { useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from "react"
import { cn } from "cn"
import {
  ArrowRightIcon, ChartColumnIcon, CheckIcon, ClockIcon, HouseIcon, LogOutIcon, MessageCircleIcon, UserPlusIcon, UsersIcon, VideoIcon, ZapIcon,
} from "lucide-react"
import { ask, useQuestion } from "@/app/confirm"
import { ConfirmHost } from "@/app/shell/ConfirmHost"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, Empty, Frame, NavItem, Segment } from "./frame"
import { call, errText, field, say, send, useTab } from "./lib"

// ---------------------------------------------------------------- what the server sends
type Role = "admin" | "user"
type User = {
  id: string; email: string; name: string; role: Role; disabled: boolean; verified: boolean
  created_at: number; last_seen: number | null; ai_calls: number; tokens: number; videos: number; clips: number
}
type Purpose = [name: string, a: number, b: number]
type Overview = {
  totals: Record<"users" | "verified" | "disabled" | "admins" | "signups_today" | "signups_7d" | "signups_30d" | "active_7d" | "ai_calls"
    | "ai_calls_today" | "tokens" | "videos" | "clips" | "recording" | "working", number>
  daily: { day: string; signups: number; tokens: number; calls: number }[]
  by_purpose: Purpose[] // [purpose, calls, tokens]
  users: User[]
  log: { t: number; admin: string; action: string; target: string; detail: string }[]
  server: {
    speech_model: boolean; ai_key: boolean; ai_provider: string; ai_model: string; google: boolean; mail: boolean; free_gb: number
    load: { busy: boolean; cpu: number; ram_free_gb: number }; running: number; waiting: number; database: string
  }
}
type Detail = {
  id: string; email: string; name: string; role: Role; disabled: boolean; created_at: number; last_seen: number | null
  signed_in_devices: number; recent: { t: number; tokens: number; purpose: string }[]; by_purpose: Purpose[] // [purpose, tokens, calls]
}
type FbStatus = "new" | "seen" | "done"
type Feedback = {
  items: { id: number; t: number; kind: string; message: string; page: string; context: string; status: FbStatus; email: string; name: string }[]
  counts: Record<FbStatus, number>
}
type Me = { name: string; email: string }

// ---------------------------------------------------------------- formats (ADM-OVR-12, ADM-USR-09)
const num = (v: unknown) => (Number(v) || 0).toLocaleString()
const kfmt = (v: number) => (v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "k" : String(v))
const when = (t: number | null) => (t ? new Date(t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never")
const day = (t: number | null) => (t ? new Date(t * 1000).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "Never")
function ago(t: number | null) {
  if (!t) return "Never"
  const s = Date.now() / 1000 - t
  return s < 300 ? "Now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : s < 30 * 86400 ? Math.floor(s / 86400) + " d ago" : day(t)
}
const calls = (n: number) => `${num(n)} call${n === 1 ? "" : "s"}`
const ACTION: Record<string, string> = { disable: "Disabled an account", enable: "Enabled an account", delete: "Deleted an account", "role:admin": "Made an admin", "role:user": "Removed admin" }
const nameOf = (u: { name: string; email: string }) => u.name || u.email.split("@")[0]

// ---------------------------------------------------------------- tabs (ADM-HDR-02, ADM-HDR-09)
const TABS = ["overview", "users", "feedback", "activity"] as const
type Tab = (typeof TABS)[number]
const META: Record<Tab, [string, ComponentType<{ className?: string }>, string]> = {
  overview: ["Overview", HouseIcon, "Sign-ups, videos and AI use across this ClipCrest server."],
  users: ["Users", UsersIcon, "Every account. Open one to see how much it uses the AI."],
  feedback: ["Feedback", MessageCircleIcon, "Bug reports, feature ideas and other messages from users."],
  activity: ["Activity", ClockIcon, "Everything admins have done, newest first."],
}
type Filter = "all" | "unconfirmed" | "disabled" | "admins"
type Sort = "created_at" | "last_seen" | "ai_calls" | "tokens" | "videos" | "clips"

export function Admin() {
  const { tab, go, href } = useTab("/admin", TABS)
  const [data, setData] = useState<Overview | null>(null)
  const [failed, setFailed] = useState("")
  const [me, setMe] = useState<Me | null>(null)
  const [earn, setEarn] = useState<string | null>(null)
  const [fb, setFb] = useState<Feedback | null>(null)
  const [fbStatus, setFbStatus] = useState<FbStatus | "">("new")
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [sort, setSort] = useState<Sort>("created_at")
  const [open, setOpen] = useState<string | null>(null) // the account in the dialog
  const question = useQuestion()

  /** The overview. A failed load shows "Couldn't load" (ADM-ERR-04), except for the quiet 30-second poll (Q-64). */
  async function load(quiet = false) {
    try {
      const d = await call<Overview>("/api/admin/overview")
      setData(d)
      setFailed("")
      return true
    } catch (e) {
      if (!quiet) setFailed(errText(e))
      return false
    }
  }
  async function loadFb(status = fbStatus, quiet = false) {
    try {
      const d = await call<Feedback>("/api/admin/feedback" + (status ? "?status=" + status : ""))
      setFb(d)
      return true
    } catch (e) {
      if (!quiet) say(errText(e), "bad")
      return false
    }
  }

  // Start-up (ADM-POLL-02): who is signed in, whether this server has Earn, the overview, and the feedback counts
  // for the sidebar badge (Q-61: it used to appear only after opening Feedback).
  useEffect(() => {
    void call<{ user: Me | null }>("/api/auth/me")
      .then((r) => setMe(r.user), () => {})
      .then(() => call<{ earn_url: string | null }>("/api/public"))
      .then((r) => setEarn(r.earn_url), () => {}) // no Earn on this server: no link to it
      .then(() => Promise.all([load(), loadFb()]))
  }, [])

  // Every 30 seconds while the page is visible and no dialog is open (ADM-POLL-01, ADM-UDLG-09). Feedback too (Q-61).
  const tick = useRef(() => {})
  useEffect(() => {
    tick.current = () => {
      if (open || question || document.visibilityState !== "visible") return
      void load(true)
      void loadFb(fbStatus, true)
    }
  })
  useEffect(() => {
    const t = setInterval(() => tick.current(), 30000)
    return () => clearInterval(t)
  }, [])

  // Refresh (ADM-HDR-10). "Up to date" only when both loads worked (Q-63).
  async function refresh() {
    const [a, b] = await Promise.all([load(), loadFb()])
    if (a && b) say("Up to date", "ok")
  }

  // Disable or enable (ADM-ACC-01..03). The account dialog closes, then the question opens; Q-59: the old page's
  // question answered "No" by itself, so the request was never sent.
  async function setDisabled(u: Detail, off: boolean) {
    setOpen(null)
    const yes = await ask(
      off ? "Disable this account?" : "Enable this account?",
      off ? `${u.email} is signed out everywhere and cannot sign in until you enable the account again. Their data is kept.` : `${u.email} will be able to sign in again.`,
      off ? "Disable account" : "Enable account",
      off,
    )
    if (!yes) return
    try {
      await send(`/api/admin/users/${encodeURIComponent(u.id)}/disabled`, { disabled: off })
      say(off ? "Account disabled" : "Account enabled", "ok")
      await load()
    } catch (e) {
      say(errText(e), "bad")
    }
  }

  // Delete (ADM-ACC-05, ADM-ACC-06): the browser's own question, where the email is typed.
  async function remove(u: Detail) {
    setOpen(null)
    await new Promise((r) => setTimeout(r, 150)) // let the account dialog close before the browser's question
    const typed = prompt(`Delete ${u.email} and everything in the account for good?\n\nCreators, recordings, videos and clips are all removed. This cannot be undone.\n\nType the email address to confirm:`)
    if (!typed) return
    try {
      await send(`/api/admin/users/${encodeURIComponent(u.id)}/delete`, { confirm: typed })
      say("Account deleted", "ok")
      await load()
    } catch (e) {
      say(errText(e), "bad")
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {})
    location.href = "/"
  }

  const [title, , subtitle] = META[tab]
  // "Earn campaigns" goes to the Earn admin of the site that has the campaigns (Q-70: it was always this server's).
  const earnAdmin = earn && (earn.startsWith("/") ? "/admin/earn" : earn.replace(/\/earn$/, "/admin/earn"))

  return (
    <>
      <Frame
        navLabel="Admin"
        heading="Admin"
        title={title}
        subtitle={subtitle}
        actions={<Button size="sm" onClick={() => void refresh()}>Refresh</Button>}
        nav={TABS.map((k) => (
          <NavItem
            key={k}
            href={href(k)}
            onGo={() => go(k)}
            on={tab === k}
            icon={META[k][1]}
            label={META[k][0]}
            count={k === "users" && data ? num(data.totals.users) : k === "feedback" && fb?.counts.new ? num(fb.counts.new) : undefined}
          />
        ))}
        foot={
          <>
            {me && (
              <div className="hidden truncate px-2.5 pt-2.5 pb-0.5 text-xs text-frame-dim min-[900px]:block">
                <b className="block truncate text-[13px] font-semibold text-frame-text">{me.name}</b>
                <span>{me.email}</span>
              </div>
            )}
            {earnAdmin && <NavItem href={earnAdmin} icon={ArrowRightIcon} label="Earn campaigns" />}
            <NavItem href="/app" icon={ArrowRightIcon} label="Back to the app" />
            <NavItem onClick={() => void signOut()} icon={LogOutIcon} label="Sign out" />
          </>
        }
      >
        {tab === "feedback" ? (
          <FeedbackView
            fb={fb}
            status={fbStatus}
            onStatus={(s) => {
              setFbStatus(s)
              void loadFb(s)
            }}
            onSet={async (id, s) => {
              try {
                await send(`/api/admin/feedback/${id}`, { status: s })
                say(s === "done" ? "Marked done" : s === "seen" ? "Marked seen" : "Reopened", "ok")
                await loadFb()
              } catch (e) {
                say(errText(e), "bad")
              }
            }}
          />
        ) : failed ? (
          <Empty title="Couldn't load">{failed}</Empty>
        ) : !data ? (
          <Empty title="Loading…" />
        ) : tab === "overview" ? (
          <OverviewView a={data} />
        ) : tab === "users" ? (
          <UsersView a={data} q={q} setQ={setQ} filter={filter} setFilter={setFilter} sort={sort} setSort={setSort} onOpen={setOpen} />
        ) : (
          <ActivityView a={data} />
        )}
      </Frame>
      <AccountDialog id={open} row={data?.users.find((x) => x.id === open)} close={setOpen} onDisable={setDisabled} onDelete={remove} />
      <ConfirmHost />
    </>
  )
}

// ---------------------------------------------------------------- charts (ADM-OVR-06, ADM-OVR-07)

/** 30 bars, one per day, with gridlines at 0, half and the top, and the date under every fifth bar. */
function Bars({ rows, k, fmt, label }: { rows: Overview["daily"]; k: "signups" | "tokens" | "calls"; fmt: (v: number) => string; label: string }) {
  const W = 640, H = 190, pl = 44, pt = 10, pb = 22, cw = W - pl, ch = H - pt - pb
  const max = Math.max(...rows.map((r) => r[k] || 0), 0)
  const top = Math.max(2, Math.ceil(max / 2) * 2) // even, so the middle line is a whole number
  const step = cw / (rows.length || 1), bw = Math.max(3, step - 4)
  return (
    <svg viewBox={`0 0 ${W + 14} ${H}`} role="img" aria-label={label} className="block h-auto w-full text-[11px] [&_text]:fill-faint">
      {[0, 1, 2].map((i) => {
        const y = pt + ch - (ch * i) / 2
        return (
          <g key={i}>
            <line x1={pl} x2={W} y1={y} y2={y} className="stroke-line" strokeWidth={1} />
            <text x={pl - 8} y={y + 4} textAnchor="end">{fmt((top * i) / 2)}</text>
          </g>
        )
      })}
      {rows.map((r, i) => {
        const x = pl + i * step + (step - bw) / 2, h = (ch * (r[k] || 0)) / top
        return (
          <g key={r.day}>
            {h > 0 && (
              <rect x={x} y={pt + ch - h} width={bw} height={h} rx={2} className="fill-brand">
                <title>{`${r.day}: ${fmt(r[k] || 0)}`}</title>
              </rect>
            )}
            {(i % 5 === 0 || i === rows.length - 1) && <text x={x + bw / 2} y={H - 6} textAnchor="middle">{r.day.slice(8) + "/" + r.day.slice(5, 7)}</text>}
          </g>
        )
      })}
      {!max && <text x={(W + pl) / 2} y={pt + ch / 2} textAnchor="middle" className="fill-dim! text-[13px]">Nothing in the last 30 days</text>}
    </svg>
  )
}

/** Horizontal bars: a label, a reading, and a bar for the share of the second column (at least 2%). */
function HBars({ rows, fmt }: { rows: Purpose[]; fmt: (r: Purpose) => string }) {
  if (!rows.length) return <p className="text-[13px] text-dim">Nothing yet.</p>
  const total = rows.reduce((s, r) => s + r[1], 0) || 1
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r[0]}>
          <div className="mb-1.5 flex justify-between gap-2.5 text-[13px]">
            <span className="min-w-0 truncate">{r[0]}</span>
            <span className="shrink-0 whitespace-nowrap text-dim tabular-nums">{fmt(r)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <i className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (r[1] / total) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------- Overview (ADM-OVR)

function Tile({ icon: I, big, label, small }: { icon: ComponentType<{ className?: string }>; big: string; label: string; small: string }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-line bg-background p-3.5 min-[900px]:px-4.5 min-[900px]:py-4">
      <span className="mb-3.5 grid size-8 place-items-center rounded-md bg-brand-soft text-brand-deep"><I className="size-[18px]" /></span>
      <b className="truncate text-[22px] leading-[1.1] font-semibold tracking-[-0.03em] text-brand-ink tabular-nums min-[900px]:text-[26px]">{big}</b>
      <span className="mt-0.5 text-[13px] text-dim">{label}</span>
      <small className="mt-2 text-xs text-faint">{small}</small>
    </div>
  )
}

function OverviewView({ a }: { a: Overview }) {
  const t = a.totals, sv = a.server
  const ai = sv.ai_key ? `AI: ${[sv.ai_provider, sv.ai_model].filter(Boolean).join(", ") || "ready"}` : "No AI key"
  const ok = (v: boolean, l: string) => <Badge variant={v ? "ok" : "bad"}>{l}</Badge>
  const tiles = "grid grid-cols-2 gap-2.5 min-[900px]:gap-4 min-[1100px]:grid-cols-4"
  const two = "grid gap-4 min-[1100px]:grid-cols-2"
  return (
    <>
      <div className={tiles}>
        <Tile icon={UsersIcon} big={num(t.users)} label="Accounts in total" small={`${num(t.verified)} confirmed their email, ${num(t.disabled)} disabled`} />
        <Tile icon={UserPlusIcon} big={num(t.signups_7d)} label="Signed up, last 7 days" small={`${num(t.signups_today)} today, ${num(t.signups_30d)} in 30 days`} />
        <Tile icon={ClockIcon} big={num(t.active_7d)} label="Active, last 7 days" small={`${num(t.admins)} admin${t.admins === 1 ? "" : "s"}`} />
        <Tile icon={VideoIcon} big={num(t.videos)} label="Videos processed" small={`${num(t.clips)} clips made`} />
      </div>
      <div className={tiles}>
        <Tile icon={ZapIcon} big={num(t.ai_calls)} label="AI calls in total" small={`${num(t.ai_calls_today)} today`} />
        <Tile icon={ChartColumnIcon} big={kfmt(t.tokens)} label="AI tokens used" small="Counted on your own AI key" />
        <Tile icon={VideoIcon} big={num(t.recording)} label="Recording right now" small="Live streams being clipped" />
        <Tile icon={ClockIcon} big={num(t.working)} label="Videos in progress" small={`${num(sv.running)} running, ${num(sv.waiting)} waiting`} />
      </div>
      <div className={two}>
        <Card title="Sign-ups" sub="New accounts per day, last 30 days"><Bars rows={a.daily} k="signups" fmt={(v) => String(Math.round(v))} label="New accounts per day" /></Card>
        <Card title="AI usage" sub="Tokens used per day, last 30 days"><Bars rows={a.daily} k="tokens" fmt={(v) => kfmt(Math.round(v))} label="AI tokens used per day" /></Card>
      </div>
      <div className={two}>
        <Card title="AI calls" sub="Per day, last 30 days"><Bars rows={a.daily} k="calls" fmt={(v) => String(Math.round(v))} label="AI calls per day" /></Card>
        <Card title="What the AI is used for" sub="All users, all time"><HBars rows={a.by_purpose} fmt={(r) => `${calls(r[1])} · ${kfmt(r[2])} tokens`} /></Card>
      </div>
      <Card
        title="Right now"
        sub={`${num(t.recording)} recording, ${num(t.working)} video${t.working === 1 ? "" : "s"} in progress`}
        aside={
          <div className="flex flex-wrap gap-2">
            {ok(sv.ai_key, ai)}
            {ok(sv.speech_model, "Transcription")}
            {ok(sv.google, "Google sign-in")}
            {ok(sv.mail, "Email")}
            <Badge>{sv.database}</Badge>
            <Badge>{sv.free_gb} GB free</Badge>
            <Badge variant={sv.load.busy ? "warn" : "ok"}>{sv.load.busy ? "Near full: new videos are queueing" : "Has room"}</Badge>
            <Badge>Processor {sv.load.cpu}%</Badge>
            <Badge>{sv.load.ram_free_gb} GB memory free</Badge>
            <Badge>{sv.running} running, {sv.waiting} waiting</Badge>
          </div>
        }
      >
        {!sv.ai_key && (
          <p className="rounded-md bg-brand-soft px-3 py-2.5 text-[13px] text-brand-deep">
            No AI key is set, so clips are picked by loudness only. Add your own key to the .env file on the server (see .env.example) and restart.
          </p>
        )}
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- Users (ADM-USR)

function UsersView({ a, q, setQ, filter, setFilter, sort, setSort, onOpen }: {
  a: Overview; q: string; setQ: (v: string) => void; filter: Filter; setFilter: (f: Filter) => void; sort: Sort; setSort: (s: Sort) => void; onOpen: (id: string) => void
}) {
  const s = q.trim().toLowerCase()
  const rows = a.users
    .filter((u) => !s || u.email.toLowerCase().includes(s) || (u.name || "").toLowerCase().includes(s))
    .filter((u) => (filter === "unconfirmed" ? !u.verified : filter === "disabled" ? u.disabled : filter === "admins" ? u.role === "admin" : true))
    .sort((x, y) => (y[sort] || 0) - (x[sort] || 0))
  const th = (k: Sort, l: string, right = false) => (
    <TableHead className={cn("text-xs font-medium text-faint", right && "text-right")} aria-sort={sort === k ? "descending" : undefined}>
      <button type="button" onClick={() => setSort(k)} className={cn("cursor-pointer rounded-sm outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", sort === k && "text-brand-deep hover:text-brand-deep")}>
        {l}
      </button>
    </TableHead>
  )
  const open = (e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onOpen(id)
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" aria-label="Search accounts" className={cn(field, "max-w-[340px]")} />
        <Segment
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[{ k: "all", label: "All" }, { k: "unconfirmed", label: "Email not confirmed" }, { k: "disabled", label: "Disabled" }, { k: "admins", label: "Admins" }]}
        />
        <span className="text-[13px] text-dim">{num(rows.length)} of {num(a.users.length)}</span>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-medium text-faint">Account</TableHead>
              {th("created_at", "Joined")}
              {th("last_seen", "Last active")}
              {th("ai_calls", "AI calls", true)}
              {th("tokens", "AI tokens", true)}
              {th("videos", "Videos", true)}
              {th("clips", "Clips", true)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((u) => (
              <TableRow
                key={u.id}
                tabIndex={0}
                onClick={() => onOpen(u.id)}
                onKeyDown={(e) => open(e, u.id)}
                className="cursor-pointer outline-none focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <TableCell className="py-3 whitespace-normal">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <b className="font-semibold text-brand-ink">{nameOf(u)}</b>
                    {u.role === "admin" && <Badge variant="brand">Admin</Badge>}
                    {u.disabled && <Badge variant="bad">Disabled</Badge>}
                    {!u.verified && <Badge variant="warn">Email not confirmed</Badge>}
                  </div>
                  <div className="text-xs [overflow-wrap:anywhere] text-dim">{u.email}</div>
                </TableCell>
                <TableCell className="text-[13px] text-dim">{day(u.created_at)}</TableCell>
                <TableCell className="text-[13px] text-dim">{ago(u.last_seen)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(u.ai_calls)}</TableCell>
                <TableCell className="text-right tabular-nums">{kfmt(u.tokens || 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(u.videos)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(u.clips)}</TableCell>
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={7} className="whitespace-normal"><Empty title="No accounts match">Try another search or filter.</Empty></TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- the account dialog (ADM-UDLG)

function AccountDialog({ id, row, close, onDisable, onDelete }: {
  id: string | null; row: User | undefined; close: (v: null) => void; onDisable: (u: Detail, off: boolean) => void; onDelete: (u: Detail) => void
}) {
  return (
    <Dialog open={!!id} onOpenChange={(o) => !o && close(null)}>
      <DialogContent
        showCloseButton={false}
        onPointerDownOutside={(e) => e.preventDefault()} // a click beside it does nothing (ADM-UDLG-08)
        className="max-h-[calc(100svh-48px)] gap-3.5 overflow-y-auto sm:max-w-[720px]"
      >
        {id && <Account key={id} id={id} row={row} close={close} onDisable={onDisable} onDelete={onDelete} />}
      </DialogContent>
    </Dialog>
  )
}

/** "Loading…", then the account (ADM-UDLG-01). A failure closes the dialog and says why. */
function Account({ id, row, close, onDisable, onDelete }: {
  id: string; row: User | undefined; close: (v: null) => void; onDisable: (u: Detail, off: boolean) => void; onDelete: (u: Detail) => void
}) {
  const [u, setU] = useState<Detail | null>(null)
  useEffect(() => {
    let live = true
    call<Detail>(`/api/admin/users/${encodeURIComponent(id)}`).then(
      (d) => live && setU(d),
      (e) => {
        if (!live) return
        close(null)
        say(errText(e), "bad")
      },
    )
    return () => {
      live = false
    }
  }, [id, close])
  const r = row
  const fact = (big: string, label: string) => (
    <div className="rounded-md bg-muted px-3 py-2.5">
      <b className="block text-[17px] font-semibold text-brand-ink tabular-nums">{big}</b>
      <span className="text-xs text-dim">{label}</span>
    </div>
  )
  return !u ? (
    <>
      <DialogTitle className="sr-only">Account</DialogTitle>
      <DialogDescription className="text-[13px]">Loading…</DialogDescription>
    </>
  ) : (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3.5">
        <div className="min-w-0">
          <DialogTitle className="flex flex-wrap items-center gap-1.5 text-lg text-brand-ink">
            {nameOf(u)}
            {u.role === "admin" && <Badge variant="brand">Admin</Badge>}
            {u.disabled && <Badge variant="bad">Disabled</Badge>}
          </DialogTitle>
          <DialogDescription className="text-[13px] [overflow-wrap:anywhere]">{u.email}</DialogDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {u.role !== "admin" && (
            <>
              <Button size="sm" variant={u.disabled ? "secondary" : "danger"} onClick={() => onDisable(u, !u.disabled)}>{u.disabled ? "Enable account" : "Disable account"}</Button>
              <Button size="sm" variant="danger" onClick={() => onDelete(u)}>Delete account</Button>
            </>
          )}
          <Button size="sm" onClick={() => close(null)}>Close</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4">
        {fact(num(r?.ai_calls), "AI calls")}
        {fact(kfmt(r?.tokens || 0), "AI tokens")}
        {fact(num(r?.videos), "Videos")}
        {fact(num(r?.clips), "Clips")}
        {fact(day(u.created_at), "Joined")}
        {fact(ago(u.last_seen), "Last active")}
        {fact(num(u.signed_in_devices), "Signed-in devices")}
        {fact(r?.verified === false ? "No" : "Yes", "Email confirmed")}
      </div>
      <p className="rounded-md bg-brand-soft px-3 py-2.5 text-[13px] text-brand-deep">You can see how much this account uses the AI. Their videos, clips and connected accounts stay private to them.</p>
      <h3 className="mt-1.5 text-[13px] font-semibold text-dim">What they use the AI for</h3>
      <HBars rows={u.by_purpose} fmt={(x) => `${kfmt(x[1])} tokens · ${calls(x[2])}`} />
      <h3 className="mt-1.5 text-[13px] font-semibold text-dim">Latest AI calls</h3>
      {u.recent.length ? (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs font-medium text-faint">When</TableHead>
              <TableHead className="text-xs font-medium text-faint">What</TableHead>
              <TableHead className="text-right text-xs font-medium text-faint">Tokens</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {u.recent.map((x, i) => (
              <TableRow key={i}>
                <TableCell className="text-[13px] text-dim">{when(x.t)}</TableCell>
                <TableCell>{x.purpose}</TableCell>
                <TableCell className="text-right tabular-nums">{num(x.tokens)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-[13px] text-dim">No AI calls yet.</p>
      )}
    </>
  )
}

// ---------------------------------------------------------------- Feedback (ADM-FB)

const KIND: Record<string, [string, "bad" | "brand" | "default"]> = { bug: ["Bug", "bad"], idea: ["Idea", "brand"], other: ["Message", "default"] }

function FeedbackView({ fb, status, onStatus, onSet }: {
  fb: Feedback | null; status: FbStatus | ""; onStatus: (s: FbStatus | "") => void; onSet: (id: number, s: FbStatus) => void
}) {
  if (!fb) return <Empty title="Loading…" />
  const seg = (k: FbStatus | "", l: string) => ({ k, label: `${l}${k && fb.counts[k] ? ` · ${num(fb.counts[k])}` : ""}` })
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Segment label="Messages" value={status} onChange={onStatus} options={[seg("new", "New"), seg("seen", "Seen"), seg("done", "Done"), seg("", "All")]} />
      </div>
      {fb.items.length ? (
        fb.items.map((x) => (
          <Card key={x.id}>
            <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
              <Badge variant={KIND[x.kind]?.[1] ?? "default"}>{KIND[x.kind]?.[0] ?? x.kind}</Badge>
              <b className="font-semibold text-brand-ink">{x.name || x.email || "Deleted account"}</b>
              <span className="text-[13px] text-dim">{x.email} · {when(x.t)}{x.page ? " · " + x.page : ""}</span>
              <Badge variant={x.status === "done" ? "ok" : x.status === "new" ? "warn" : "default"} className="ml-auto">
                {x.status === "new" ? "New" : x.status === "seen" ? "Seen" : "Done"}
              </Badge>
            </div>
            <p className="mb-2.5 leading-relaxed whitespace-pre-wrap">{x.message}</p>
            {x.context && <p className="mb-3 rounded-md bg-muted px-2.5 py-2 text-xs [overflow-wrap:anywhere] text-dim">{x.context}</p>}
            <div className="flex flex-wrap gap-2">
              {x.status !== "seen" && <Button size="sm" onClick={() => onSet(x.id, "seen")}>Mark seen</Button>}
              {x.status !== "done" ? (
                <Button size="sm" onClick={() => onSet(x.id, "done")}><CheckIcon aria-hidden />Done</Button>
              ) : (
                <Button size="sm" onClick={() => onSet(x.id, "new")}>Reopen</Button>
              )}
              {x.email && (
                <Button size="sm" asChild>
                  <a href={`mailto:${x.email}?subject=${encodeURIComponent("About your ClipCrest feedback")}`}>Reply by email</a>
                </Button>
              )}
            </div>
          </Card>
        ))
      ) : (
        <Card>
          <Empty title="Nothing here">{status === "new" ? "No new messages. Everything has been looked at." : "Messages appear here as users send them."}</Empty>
        </Card>
      )}
    </>
  )
}

// ---------------------------------------------------------------- Activity (ADM-LOG)

function ActivityView({ a }: { a: Overview }) {
  return (
    <Card title="Admin activity" sub="A permanent record. Entries cannot be edited or removed from here.">
      {a.log.length ? (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {["When", "Admin", "Action", "Account", "Details"].map((h) => <TableHead key={h} className="text-xs font-medium text-faint">{h}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {a.log.map((l, i) => (
              <TableRow key={i}>
                <TableCell className="text-[13px] text-dim">{when(l.t)}</TableCell>
                <TableCell>{l.admin || "Removed admin"}</TableCell>
                <TableCell>{ACTION[l.action] ?? l.action}</TableCell>
                <TableCell>{l.target || ""}</TableCell>
                <TableCell className="text-[13px] text-dim">{l.detail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Empty title="Nothing yet">Account changes made by admins are recorded here.</Empty>
      )}
    </Card>
  )
}
