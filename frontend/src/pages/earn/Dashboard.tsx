import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { cn } from "cn"
import { ArrowRightIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Empty } from "./Campaigns"
import { api, toast, type Me, type Overview, type Submission, type User } from "./data"
import { PLAT, ago, date, inr2, num, parseLink, platName, safeUrl, short } from "./format"

// The clipper's own part of the page, at #me (EARN-DASH, VER, SUB, CLIPS, PROOF, PAY, PROF). Only for someone
// signed in. All four tabs stay drawn and only the open one shows, so typing in one tab is kept when another is
// opened (Q-44).

export type Tab = "submit" | "clips" | "payouts" | "profile"

type Props = {
  d: Overview
  user: User
  me: Me
  tab: Tab
  setTab: (t: Tab) => void
  link: string
  setLink: (v: string) => void
  submitFor: string
  setSubmitFor: (id: string) => void
  onOpen: (slug: string) => void
  onSignOut?: () => void
  refresh: () => Promise<unknown>
}

export function Dashboard(p: Props) {
  const { d, user: u, me: m, tab, setTab } = p
  const prof = m.profile, t = m.totals
  const warn = prof.complete ? "" : " ⚠"
  const tabs: [Tab, string, number, string][] = [
    ["submit", "Send a clip", 0, "Send"],
    ["clips", "My clips", m.submissions.length, "Clips"],
    ["payouts", "Payouts", m.payouts.length, "Payouts"],
    ["profile", "Payout profile" + warn, 0, "Profile" + warn],
  ]
  const name = prof.display_name || u.name
  const small = "text-xs text-faint"
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex items-center gap-3.5">
          <div aria-hidden className="grid size-13 place-items-center rounded-xl bg-brand text-[22px] font-extrabold text-brand-ink">{(name || "?")[0].toUpperCase()}</div>
          <div>
            <Kicker>My earnings</Kicker>
            <h2 className="text-[30px] leading-[1.05] font-semibold tracking-[-0.04em]">Hey {name}</h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {u.is_admin && <Button asChild size="sm"><a href="/admin/earn">Manage campaigns</a></Button>}
          <Button asChild size="sm"><a href={d.earn_only && !u.is_admin ? "#download" : "/app"}>Make clips</a></Button>
          {p.onSignOut && <Button size="sm" onClick={p.onSignOut}>Sign out</Button>}
        </div>
      </div>
      {!u.verified && <ConfirmEmail email={u.email} refresh={p.refresh} />}
      <div className="mt-7 grid grid-cols-4 gap-3 max-[980px]:grid-cols-2">
        <Kpi dark label="Owed to you" value={inr2(t.owed)} note="approved, waiting for payout" />
        <Kpi label="Being counted" value={"~" + inr2(t.pending_estimate)} note="estimate from current views" />
        <Kpi label="Paid to you" value={inr2(t.paid)} note={`${m.payouts.length} payout${m.payouts.length === 1 ? "" : "s"}`} />
        <Kpi label="Views" value={short(t.views)} note={`across ${t.clips} clip${t.clips === 1 ? "" : "s"}`} />
      </div>
      <div className="mt-7 flex gap-1 overflow-x-auto border-b border-line-2 max-[560px]:grid max-[560px]:grid-cols-4 max-[560px]:gap-0">
        {tabs.map(([k, label, n, shortLabel]) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px cursor-pointer border-b-2 px-3.5 py-3 text-[15px] font-semibold whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-[560px]:px-0.5 max-[560px]:text-sm",
              tab === k ? "border-foreground text-foreground" : "border-transparent text-dim hover:text-foreground",
            )}
          >
            <span className="max-[560px]:hidden">{label}</span>
            <span className="hidden max-[560px]:inline">{shortLabel}</span>
            {n > 0 && <span className="ml-1.5 rounded-full bg-line px-1.75 py-px text-xs text-dim">{n}</span>}
          </button>
        ))}
      </div>
      <div className="mt-4.5 rounded-xl border border-line bg-background p-6 max-[560px]:p-4.5">
        <div hidden={tab !== "submit"}><SendTab {...p} /></div>
        <div hidden={tab !== "clips"}><ClipsTab subs={m.submissions} refresh={p.refresh} small={small} /></div>
        <div hidden={tab !== "payouts"}><PayoutsTab m={m} /></div>
        <div hidden={tab !== "profile"}><ProfileTab key={JSON.stringify(prof)} {...p} /></div>
      </div>
    </>
  )
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="flex items-center gap-2 text-sm font-semibold text-brand-deep"><i aria-hidden className="size-1.5 rounded-full bg-brand" />{children}</p>
}

function Kpi({ label, value, note, dark }: { label: string; value: string; note: string; dark?: boolean }) {
  return (
    <div className={cn("rounded-xl border px-5 py-4.5", dark ? "surface-frame border-frame bg-frame" : "border-line bg-background")}>
      <span className={cn("block text-[13px]", dark ? "text-frame-dim" : "text-dim")}>{label}</span>
      <b className={cn("mt-1 block text-[30px] leading-[1.1] font-bold tracking-[-0.04em] tabular-nums", dark ? "text-brand" : "text-foreground")}>{value}</b>
      <small className={cn("text-xs", dark ? "text-frame-dim" : "text-faint")}>{note}</small>
    </div>
  )
}

/** A soft box with a sentence and, optionally, a button (the old page's .note). */
function Note({ tone, children, action }: { tone: "warn" | "info"; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2.5 rounded-lg px-3.5 py-3 text-sm", tone === "warn" ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand-deep")}>
      <span className="min-w-0 flex-[1_1_320px]">{children}</span>
      {action}
    </div>
  )
}

/** Confirm the email with the six-digit code (EARN-VER-01..03). */
function ConfirmEmail({ email, refresh }: { email: string; refresh: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const confirm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem("code") as HTMLInputElement
    setBusy(true)
    try {
      await api("/api/auth/verify-code", { method: "POST", body: { code: input.value } })
      toast("Email confirmed. You're ready to earn.", "ok")
      await refresh()
    } catch (err) {
      toast((err as Error).message, "bad")
      input.select()
    }
    setBusy(false)
  }
  const resend = async () => {
    setSending(true) // not sent twice while the first is on its way (Q-47)
    try {
      const r = await api<{ verified?: boolean }>("/api/auth/resend-verification", { method: "POST" })
      if (r.verified) {
        toast("Your email is already confirmed.", "ok")
        await refresh()
      } else toast("A new code is on its way. Check your spam folder too.", "ok")
    } catch (err) {
      toast((err as Error).message, "bad")
    }
    setSending(false)
  }
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-lg bg-warn-soft px-3.5 py-3 text-sm text-warn">
      <span className="min-w-0 flex-[1_1_320px]">Confirm your email to join campaigns and send clips. We sent a 6-digit code to <b className="font-semibold">{email}</b>.</span>
      <form onSubmit={confirm} className="flex flex-wrap items-center gap-2">
        <Input
          name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" aria-label="6-digit code"
          className="h-9 w-[120px] text-center text-lg tracking-[4px]"
        />
        <Button size="sm" variant="primary" type="submit" disabled={busy}>Confirm</Button>
        <Button size="sm" type="button" disabled={sending} onClick={resend}>Send a new code</Button>
      </form>
    </div>
  )
}

const selectClass =
  "h-10 w-full min-w-0 cursor-pointer rounded-md border border-input bg-background px-3 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
const sideBox = "rounded-xl border border-line bg-muted p-5 [&_h3]:mb-3 [&_h3]:text-[15px] [&_h3]:font-semibold [&_ol]:grid [&_ol]:list-decimal [&_ol]:gap-2 [&_ol]:pl-4.5 [&_ol]:text-sm [&_ol]:text-dim [&_b]:font-semibold [&_b]:text-foreground"

function Field({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-3.5 flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[13px] font-medium text-dim">{label}</Label>
      {children}
      {hint}
    </div>
  )
}

/** Send a clip (EARN-SUB-01..09): the profile comes first, then a joined campaign, then the form. */
function SendTab({ d, me, setTab, link, setLink, submitFor, setSubmitFor, onOpen, refresh }: Props) {
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const prof = me.profile
  const joinedOpen = d.campaigns.filter((c) => c.open && me.joined.includes(c.id))
  const openNotJoined = d.campaigns.filter((c) => c.open && !me.joined.includes(c.id))

  if (!prof.complete)
    return (
      <Note tone="warn" action={<Button size="sm" className="surface-frame border-frame bg-frame text-white hover:border-frame-3 hover:bg-frame-3" onClick={() => setTab("profile")}>Set it up</Button>}>
        Set up your payout profile first: UPI ID, WhatsApp number and at least one account handle. Clips are matched to these handles.
      </Note>
    )
  if (!joinedOpen.length) {
    const soon = d.campaigns.some((c) => c.state === "soon" || c.state === "starts")
    const first = openNotJoined[0]
    return (
      // the button sits below the sentence that says "below" (Q-39)
      <div className="flex flex-col items-start gap-3 rounded-lg bg-brand-soft px-3.5 py-3 text-sm text-brand-deep">
        <span>
          {first ? "Join a campaign first. Open one below and press Join."
            : (soon ? "Campaigns are coming soon. Fill in your payout profile now so you can join the moment one opens. " : "") + "No campaign is open right now. You'll see it here the moment one starts."}
        </span>
        {first && <Button size="sm" className="surface-frame border-frame bg-frame text-white hover:border-frame-3 hover:bg-frame-3" onClick={() => onOpen(first.slug)}>See {first.title}</Button>}
      </div>
    )
  }

  const camp = joinedOpen.find((c) => c.id === submitFor) ?? joinedOpen[0]
  const r = parseLink(link)
  let check: [ok: boolean, text: string] | null = null
  if (r && "err" in r) check = [false, r.err]
  else if (r) {
    const mine = prof[r.platform]
    check = !mine ? [false, `Add your ${platName(r.platform)} handle in your profile`]
      : r.handle && r.handle !== mine ? [false, `This is ${r.handle}, not ${mine}`]
        : [true, `✓ ${PLAT[r.platform][0]}`]
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const s = await api<Submission>("/api/earn/submissions", { method: "POST", body: { campaign: camp.id, url: link, note } })
      toast(`Clip sent. ${s.checks.owner === true ? "Your account is confirmed. " : ""}Views are counted on ${date(s.ready_at)}.`, "ok")
      setLink("")
      setNote("")
      setTab("clips")
      await refresh()
    } catch (err) {
      toast((err as Error).message, "bad")
    }
    setBusy(false)
  }

  return (
    <div className="grid grid-cols-[1.2fr_.8fr] items-start gap-4.5 max-[980px]:grid-cols-1">
      <form id="subForm" autoComplete="off" onSubmit={send}>
        <Field id="e-campaign" label="Campaign">
          <select id="e-campaign" name="campaign" value={camp.id} onChange={(e) => setSubmitFor(e.target.value)} className={selectClass}>
            {joinedOpen.map((c) => <option key={c.id} value={c.id}>{c.title} · {inr2(c.rate_per_1k)}/1K</option>)}
          </select>
        </Field>
        <Field
          id="e-link"
          label="Clip link"
          hint={
            <>
              {check && (
                <span className={cn("w-fit rounded-md px-2.5 py-1 text-xs font-semibold", check[0] ? "bg-good-soft text-good" : "bg-bad-soft text-bad")}>{check[1]}</span>
              )}
              <p className="text-xs text-faint">Send each clip once, after it's posted and public.</p>
            </>
          }
        >
          <Input
            id="e-link" name="url" required value={link} onChange={(e) => setLink(e.target.value)}
            placeholder="https://youtube.com/shorts/…  or an Instagram, X or TikTok link" className="h-11.5"
          />
        </Field>
        <Field id="e-note" label="Note for the reviewer (optional)">
          <Input id="e-note" name="note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. posted within 30 minutes of the moment" className="h-11.5" />
        </Field>
        <Button type="submit" variant="primary" size="lg" disabled={busy} className="h-12.5 w-full">
          {busy ? "Checking the clip…" : <>Send clip for verification <ArrowRightIcon aria-hidden /></>}
        </Button>
      </form>
      <div className={sideBox}>
        <h3>What happens next</h3>
        <ol>
          <li>The link is checked right away: your account, posting time, caption tag and duplicates.</li>
          {/* the chosen campaign's waiting days, not the first one's (Q-38) */}
          <li>Views are counted {camp.hold_days} days after posting{prof.youtube ? ", automatically for YouTube" : ""}.</li>
          <li>For Instagram and X, add a screenshot of the clip's views (Insights) in <b>My clips</b> once the waiting days are over.</li>
          <li>Once approved, the amount is owed and gets paid to <b>{prof.upi}</b>.</li>
        </ol>
      </div>
    </div>
  )
}

function StatusChip({ s }: { s: Submission }) {
  if (s.status === "pending")
    return s.ready ? <Badge className="bg-brand-soft text-brand-deep">Ready for review</Badge> : <Badge variant="warn">Counting views · {date(s.ready_at)}</Badge>
  if (s.status === "approved") return <Badge variant="ok">Approved · owed</Badge>
  if (s.status === "paid") return <Badge className="bg-frame text-brand">Paid</Badge>
  if (s.status === "rejected") return <Badge variant="bad">Not approved</Badge>
  return <>{s.status}</>
}

function CheckChips({ c }: { c: Submission["checks"] }) {
  const one = (v: boolean | null | undefined, yes: string, no: string, unknown = "") =>
    v === true ? <span className="bg-good-soft text-good">✓ {yes}</span>
      : v === false ? <span className="bg-bad-soft text-bad">✕ {no}</span>
        : unknown ? <span className="bg-muted text-dim">{unknown}</span> : null
  return (
    <div className="flex flex-wrap gap-1 [&>span]:rounded-md [&>span]:px-1.75 [&>span]:py-0.5 [&>span]:text-[11px] [&>span]:font-semibold">
      {one(c.owner, "Your account", "Not your account", "Account: by hand")}
      {one(c.after_start, "On time", "Too early")}
      {one(c.tag, "Tag found", "Tag missing")}
    </div>
  )
}

const th = "border-b border-line px-2.5 pb-2.5 text-left text-xs font-medium text-faint"
const td = "border-b border-line px-2.5 py-3.5 align-middle [tr:last-child>&]:border-b-0"

/** My clips (EARN-CLIPS-01..09) with the proof screenshot (EARN-PROOF-01..03). */
function ClipsTab({ subs, refresh, small }: { subs: Submission[]; refresh: () => Promise<unknown>; small: string }) {
  const withdraw = async (id: number) => {
    if (!confirm("Remove this clip? You can send it again later.")) return
    try {
      await api("/api/earn/submissions/" + id, { method: "DELETE" })
      toast("Clip removed.")
      await refresh()
    } catch (e) {
      toast((e as Error).message, "bad")
    }
  }
  const upload = async (id: number, input: HTMLInputElement) => {
    const f = input.files?.[0]
    if (!f) return
    const fd = new FormData()
    fd.append("file", f)
    input.value = "" // the same file can be picked again
    toast("Uploading the screenshot…")
    try {
      await api(`/api/earn/submissions/${id}/proof`, { method: "POST", body: fd })
      toast("Proof added. A reviewer will check it.", "ok")
      await refresh()
    } catch (e) {
      toast((e as Error).message, "bad")
    }
  }

  if (!subs.length) return <Empty title="No clips yet">Send your first clip from the Send a clip tab.</Empty>
  return (
    <div className="overflow-x-auto">
      <table className="e-stack w-full border-collapse text-sm">
        <thead>
          <tr><th className={th}>Clip</th><th className={th}>Checks</th><th className={cn(th, "text-right")}>Views</th><th className={cn(th, "text-right")}>Earnings</th><th className={th}>Status</th><th className={th} /></tr>
        </thead>
        <tbody>
          {subs.map((s) => (
            <tr key={s.id}>
              <td className={cn(td, "full")}>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <a href={safeUrl(s.url)} target="_blank" rel="noopener" className="block max-w-[280px] truncate rounded-sm font-medium transition-colors hover:text-brand-deep">
                    {PLAT[s.platform]?.[0] ?? s.platform} · {s.url.replace(/^https?:\/\/(www\.)?/, "")}
                  </a>
                  <small className={small}>{s.campaign} · sent {ago(s.submitted_at)}{s.views_source === "api" ? " · views from YouTube" : ""}</small>
                  {s.review_note && <small className={cn("text-xs", s.status === "rejected" ? "text-bad" : "text-dim")}>{s.review_note}</small>}
                </div>
              </td>
              <td className={cn(td, "full")}><CheckChips c={s.checks} /></td>
              <td data-l="Views" className={cn(td, "text-right font-semibold tabular-nums")}>{num(s.views)}</td>
              <td data-l="Earnings" className={cn(td, "text-right font-semibold tabular-nums")}>
                {s.status === "approved" || s.status === "paid" ? inr2(s.amount) : s.status === "rejected" ? "—" : "~" + inr2(s.estimate)}
              </td>
              <td data-l="Status" className={td}><StatusChip s={s} /></td>
              <td className={cn(td, "full")}>
                <div className="flex justify-end gap-1.5 max-[560px]:justify-start">
                  {s.status === "pending" && (
                    <>
                      <ProofButton s={s} onFile={upload} />
                      <Button size="sm" title="Remove this clip" onClick={() => void withdraw(s.id)}>Remove</Button>
                    </>
                  )}
                  {s.has_proof && <Button asChild size="sm"><a href={`/api/earn/proof/${s.id}`} target="_blank" rel="noopener">Proof</a></Button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** "Add proof": a real button (the old page used a label, which the keyboard could not reach) that opens the row's
 *  hidden file picker. The picker keeps data-proof="<clip id>", as before. */
function ProofButton({ s, onFile }: { s: Submission; onFile: (id: number, input: HTMLInputElement) => Promise<void> }) {
  const file = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button size="sm" title="Add a screenshot of the clip's Insights showing the views" onClick={() => file.current?.click()}>
        {s.has_proof ? "Replace proof" : "Add proof"}
      </Button>
      <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden data-proof={s.id} onChange={(e) => void onFile(s.id, e.currentTarget)} />
    </>
  )
}

/** Payouts (EARN-PAY-01..02). */
function PayoutsTab({ m }: { m: Me }) {
  if (!m.payouts.length)
    return <Empty title="No payouts yet">Approved clips show up as owed. When the money is sent to your UPI, it's listed here.</Empty>
  return (
    <div className="overflow-x-auto">
      <table className="e-stack w-full border-collapse text-sm">
        <thead>
          <tr><th className={th}>Date</th><th className={th}>Clips</th><th className={th}>Sent to</th><th className={th}>Reference</th><th className={cn(th, "text-right")}>Amount</th></tr>
        </thead>
        <tbody>
          {m.payouts.map((x) => (
            <tr key={x.id}>
              <td data-l="Date" className={td}>{new Date(x.created_at * 1000).toLocaleDateString("en-IN")}</td>
              <td data-l="Clips" className={td}>{x.clips}</td>
              <td data-l="Sent to" className={td}>{x.upi}</td>
              <td data-l="Reference" className={td}>{x.ref || "—"}</td>
              <td data-l="Amount" className={cn(td, "text-right font-semibold tabular-nums")}>{inr2(x.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const PROFILE_FIELDS: [name: keyof Me["profile"], label: string, placeholder: string][][] = [
  [["display_name", "Name on the leaderboard", ""], ["city", "City", "Mumbai"]],
  [["upi", "UPI ID for payouts *", "name@okaxis"], ["whatsapp", "WhatsApp number *", "+91 98765 43210"]],
  [["youtube", "YouTube channel", "@yourchannel"], ["instagram", "Instagram", "@yourpage"]],
  [["x", "X", "@yourhandle"], ["tiktok", "TikTok", "@you"]],
]

/** The payout profile (EARN-PROF-01..06). Drawn again from the server's tidied values after each save. */
function ProfileTab({ user, me, setTab, refresh }: Props) {
  const [busy, setBusy] = useState(false)
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget).entries())
    setBusy(true)
    try {
      await api("/api/earn/profile", { method: "PUT", body })
      toast("Profile saved.", "ok")
      setTab("submit")
      await refresh()
    } catch (err) {
      toast((err as Error).message, "bad")
    }
    setBusy(false)
  }
  return (
    <form id="profForm" autoComplete="off" onSubmit={save} className="grid grid-cols-[1.2fr_.8fr] items-start gap-4.5 max-[980px]:grid-cols-1">
      <div>
        {PROFILE_FIELDS.map((row, i) => (
          <div key={i} className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
            {row.map(([name, label, placeholder]) => (
              <Field key={name} id={"e-" + name} label={label}>
                <Input
                  id={"e-" + name} name={name} defaultValue={String(me.profile[name] ?? "")} placeholder={placeholder || user.name}
                  maxLength={name === "display_name" ? 40 : undefined} className="h-11.5"
                />
              </Field>
            ))}
          </div>
        ))}
        <Button type="submit" variant="primary" size="lg" disabled={busy}>Save profile</Button>
      </div>
      <div className={sideBox}>
        <h3>Why we need this</h3>
        <ol>
          <li>Your handles prove the clips you send are yours. A clip from any other account is refused.</li>
          <li>Your UPI ID is where payouts go. Double-check it.</li>
          <li>We only use your WhatsApp number for campaign updates and payout questions.</li>
        </ol>
      </div>
    </form>
  )
}
