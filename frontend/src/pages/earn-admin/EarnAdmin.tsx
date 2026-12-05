// The Earn admin (/admin/earn and /admin/earn/<tab>): campaigns, the clip review queue, clippers, payouts and
// the YouTube key. docs/FEATURES.md section 15 (EADM-*). Data loads on each tab switch and after each action;
// there is no polling (EADM-NAV-05).
import { useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from "react"
import { cn } from "cn"
import { ArrowLeftIcon, BanknoteIcon, CircleCheckIcon, ExternalLinkIcon, FlagIcon, HouseIcon, SettingsIcon, UsersIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, Empty, Frame, NavItem } from "../admin/frame"
import { call, errText, field, say, send, useTab } from "../admin/lib"
import { Chip, Kpi, kpis } from "./bits"
import { CampaignForm } from "./CampaignForm"
import { fmtWhen, HANDLE_LABEL, HANDLE_URL, inr, num, waLink } from "./format"
import { Review, type QFilter } from "./Review"
import type { Campaign, Clipper, Owed, Queue, Status, Summary } from "./types"

const TABS = ["overview", "campaigns", "review", "clippers", "payouts", "settings"] as const
type Tab = (typeof TABS)[number]
const META: Record<Tab, [string, ComponentType<{ className?: string }>, string]> = {
  overview: ["Overview", HouseIcon, "Campaigns, clips waiting for review, and money owed"],
  campaigns: ["Campaigns", FlagIcon, "Create campaigns, set budgets and rates, and go live"],
  review: ["Review clips", CircleCheckIcon, "Check each clip, set its views, then approve or reject it"],
  clippers: ["Clippers", UsersIcon, "Everyone who signed up: payout details, account handles and campaigns"],
  payouts: ["Payouts", BanknoteIcon, "What each clipper is owed, and the record of what was sent"],
  settings: ["Settings", SettingsIcon, "The YouTube key that counts views automatically"],
}
/** One message at a time, 4 seconds (EADM-ERR-04). */
const tell = (m: string, k: "" | "ok" | "bad" = "") => say(m, k, true)
const run = (fn: () => Promise<unknown>) => void fn().catch((e) => tell(errText(e), "bad"))

/** Why a live campaign is not taking clips (EADM-CAMP-05). */
const whyNotOpen = (c: Campaign) =>
  c.state === "starts" ? `opens ${fmtWhen(c.starts_at)}. Clippers see it as locked until then` : c.state === "full" ? "the budget is used up" : c.state === "ended" ? "the end date has passed" : ""

export function EarnAdmin() {
  const { tab, go, href } = useTab("/admin/earn", TABS)
  const [sum, setSum] = useState<Summary | null>(null)
  const [camps, setCamps] = useState<Campaign[]>([])
  const [queue, setQueue] = useState<Queue | null>(null)
  const [owed, setOwed] = useState<Owed | null>(null)
  const [clippers, setClippers] = useState<Clipper[] | null>(null)
  const [mail, setMail] = useState<boolean | null>(null)
  const [filt, setFiltState] = useState<QFilter>({ status: "pending", camp: "", q: "" })
  const [form, setForm] = useState<Campaign | "new" | null>(null)
  const now = useRef({ tab, filt }) // for the loaders: the open tab and filters, also from inside timers
  useEffect(() => {
    now.current = { tab, filt }
  })
  const timer = useRef(0)

  const loadQueue = async (f = now.current.filt) =>
    setQueue(await call<Queue>(`/api/admin/earn/submissions?status=${f.status === "all" ? "" : f.status}&campaign=${encodeURIComponent(f.camp)}&q=${encodeURIComponent(f.q)}`))

  /** The summary and the campaigns, plus what the open tab shows (EADM-NAV-04). Returns the campaigns. */
  async function load(t: Tab = now.current.tab) {
    const [s, c] = await Promise.all([call<Summary>("/api/admin/earn/summary"), call<Campaign[]>("/api/admin/earn/campaigns")])
    setSum(s)
    setCamps(c)
    if (t === "review") await loadQueue()
    if (t === "payouts") setOwed(await call<Owed>("/api/admin/earn/owed"))
    if (t === "clippers") setClippers((await call<{ clippers: Clipper[] }>("/api/admin/earn/clippers")).clippers)
    if (t === "settings") setMail((await call<{ mail: boolean }>("/api/public").catch(() => ({ mail: false }))).mail)
    return c
  }
  const reload = (t?: Tab) => run(() => load(t))

  // Each tab (and Back or Forward) loads its data (Q-76: Back used to break the page).
  useEffect(() => {
    reload(tab)
  }, [tab])

  /** The review filters. Status and campaign load the queue at once; typing waits until 350 ms after the last key. */
  function setFilt(p: Partial<QFilter>) {
    const f = { ...now.current.filt, ...p }
    now.current.filt = f
    setFiltState(f)
    clearTimeout(timer.current)
    if ("q" in p) timer.current = window.setTimeout(() => run(() => loadQueue(f)), 350)
    else run(() => loadQueue(f))
  }

  const setStatus = (c: Campaign, s: Status) => run(async () => {
    const r = await send<Campaign>(`/api/admin/earn/campaigns/${encodeURIComponent(c.id)}`, { status: s }, "PUT")
    if (r.state === "open") tell("Live and open. Clippers can join now.", "ok")
    else if (r.state === "starts") tell(`Live. It opens ${fmtWhen(r.starts_at)}, and shows locked until then.`)
    else if (s === "live" && (r.state === "full" || r.state === "ended")) tell(`Campaign is now live, but not open: ${whyNotOpen(r)}.`) // Q-85
    else tell(`Campaign is now ${s === "soon" ? "coming soon" : s}.`, "ok")
    await load()
  })
  const toReview = (c: Campaign) => {
    const f = { ...filt, status: "pending" as const, camp: c.id }
    now.current.filt = f
    setFiltState(f)
    if (tab === "review") reload()
    else go("review")
  }

  const [title, , subtitle] = META[tab]
  const ready = !!sum

  return (
    <>
      <Frame
        navLabel="Earn"
        heading="Earn"
        title={title}
        subtitle={subtitle}
        actions={
          tab === "overview" || tab === "campaigns" ? <Button variant="primary" onClick={() => setForm("new")}>+ New campaign</Button>
            : tab === "review" ? (
              <Button onClick={() => run(async () => {
                const r = await send<{ updated: number }>("/api/admin/earn/refresh", {})
                tell(`${r.updated} YouTube clips updated.`, "ok")
                await load()
              })}>Refresh YouTube views</Button>
            ) : tab === "payouts" ? <Button asChild><a href="/api/admin/earn/owed.csv">Download CSV</a></Button>
              : null
        }
        nav={TABS.map((k) => (
          <NavItem
            key={k}
            href={href(k)}
            onGo={() => (k === tab ? reload() : go(k))}
            on={tab === k}
            icon={META[k][1]}
            label={META[k][0]}
            count={k === "review" && sum?.pending ? num(sum.pending) : k === "payouts" && sum?.owed_people ? num(sum.owed_people) : undefined}
          />
        ))}
        foot={
          <>
            <NavItem href="/earn" newTab icon={ExternalLinkIcon} label="Open the Earn page" />
            <NavItem href="/admin" icon={ArrowLeftIcon} label="Admin dashboard" />
            <NavItem href="/app" icon={ArrowLeftIcon} label="Back to the app" />
          </>
        }
      >
        {!ready ? (
          <p className="text-dim">Loading…</p>
        ) : tab === "overview" ? (
          <>
            {!sum.settings.youtube_ready && (
              <Note warn>
                No YouTube API key yet, so YouTube views have to be typed in by hand. Adding a key takes 2 minutes.
                <Button className="ml-auto" onClick={() => go("settings")}>Add key</Button>
              </Note>
            )}
            <div className={kpis}>
              <Kpi hi label="Waiting for review" value={num(sum.pending)} />
              <Kpi label="Owed to clippers" value={inr(sum.owed_total)} />
              <Kpi label="Paid out, all time" value={inr(sum.overview.paid_out)} />
              <Kpi label="Open budget" value={inr(sum.overview.live_budget)} />
            </div>
            <Card title="Campaigns"><CampTable cs={camps.slice(0, 6)} onStatus={setStatus} onEdit={setForm} onReview={toReview} /></Card>
            <Card title="Clips by status">
              <div className={kpis}>
                {(["pending", "approved", "paid", "rejected"] as const).map((k) => <Kpi key={k} label={<Chip s={k} />} value={num(sum.counts[k])} />)}
              </div>
            </Card>
          </>
        ) : tab === "campaigns" ? (
          <Card><CampTable cs={camps} onStatus={setStatus} onEdit={setForm} onReview={toReview} /></Card>
        ) : tab === "review" ? (
          <Review queue={queue} camps={camps} filt={filt} setFilt={setFilt} reload={load} reloadQueue={loadQueue} />
        ) : tab === "clippers" ? (
          <Clippers list={clippers} />
        ) : tab === "payouts" ? (
          <Payouts o={owed} reload={load} />
        ) : (
          <Settings s={sum.settings} mail={mail} reload={load} />
        )}
      </Frame>
      <CampaignForm c={form} setOpen={setForm} reload={load} />
    </>
  )
}

function Note({ warn, children, className }: { warn?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-lg px-3.5 py-3", warn ? "bg-warn-soft text-[#5C3400]" : "bg-brand-soft text-brand-deep", className)}>
      {children}
    </div>
  )
}

const head = "text-xs font-medium text-faint"
const xs = "h-7 rounded-md px-2.5 text-xs"

// ---------------------------------------------------------------- campaigns (EADM-CAMP)

function CampTable({ cs, onStatus, onEdit, onReview }: { cs: Campaign[]; onStatus: (c: Campaign, s: Status) => void; onEdit: (c: Campaign) => void; onReview: (c: Campaign) => void }) {
  if (!cs.length) return <Empty title="No campaigns yet">Create one, set the budget and rate, and go live.</Empty>
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {["Campaign", "Status", "Rate", "Budget used", "Clippers", "Clips", "To review", ""].map((h, i) => <TableHead key={i} className={head}>{h}</TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {cs.map((c) => (
          <TableRow key={c.id} className="[&>td]:py-3">
            <TableCell>
              <b className="font-semibold">{c.title}</b>
              <div className="text-xs text-faint">{c.creator_name} · /earn#c={c.slug}</div>
            </TableCell>
            <TableCell className="whitespace-normal">
              <Chip s={c.status} />
              {c.status === "live" && !c.open && <div className="mt-1 max-w-[200px] text-xs text-warn">Not open yet: {whyNotOpen(c)}</div>}
              {c.status === "soon" && <div className="mt-1 text-xs text-faint">Shown locked on the site</div>}
            </TableCell>
            <TableCell className="font-semibold tabular-nums">{inr(c.rate_per_1k)}/1K</TableCell>
            <TableCell>
              <div className="h-[7px] w-[120px] overflow-hidden rounded-full border border-line bg-muted"><i className="block h-full bg-brand" style={{ width: `${c.used_pct}%` }} /></div>
              <div className="text-xs text-dim">{inr(c.committed)} of {inr(c.budget)}</div>
            </TableCell>
            <TableCell className="font-semibold tabular-nums">{num(c.clippers)}</TableCell>
            <TableCell className="font-semibold tabular-nums">{num(c.clips)}</TableCell>
            <TableCell>{c.pending ? <Button size="sm" className={xs} onClick={() => onReview(c)}>{num(c.pending)} to review</Button> : "—"}</TableCell>
            <TableCell>
              <div className="flex justify-end gap-1.5">
                {c.status !== "live" ? (
                  <Button size="sm" variant="primary" className={xs} onClick={() => onStatus(c, "live")}>Go live</Button>
                ) : (
                  <Button size="sm" className={xs} onClick={() => onStatus(c, "paused")}>Pause</Button>
                )}
                {c.status !== "ended" && <Button size="sm" className={xs} onClick={() => onStatus(c, "ended")}>End</Button>}
                <Button size="sm" className={xs} onClick={() => onEdit(c)}>Edit</Button>
                <Button size="sm" className={xs} asChild><a href={`/earn#c=${c.slug}`} target="_blank" rel="noopener">View</a></Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

// ---------------------------------------------------------------- clippers (EADM-CLIP)

function Clippers({ list }: { list: Clipper[] | null }) {
  const [q, setQ] = useState("")
  if (!list) return <p className="text-dim">Loading…</p>
  const s = q.toLowerCase()
  const shown = list.filter((c) => !s || [c.name, c.email, c.upi, c.whatsapp, c.city, ...Object.values(c.handles)].join(" ").toLowerCase().includes(s))
  const link = "underline-offset-2 transition-colors hover:text-brand-deep hover:underline"
  return (
    <>
      <div className={kpis}>
        <Kpi label="Signed up" value={num(list.length)} />
        <Kpi label="Email confirmed" value={num(list.filter((c) => c.email_confirmed).length)} />
        <Kpi hi label="Payout profile done" value={num(list.filter((c) => c.profile_complete).length)} />
        <Kpi label="In a campaign" value={num(list.filter((c) => c.campaigns.length).length)} />
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, UPI, WhatsApp or handle" aria-label="Search clippers" className={cn(field, "max-w-[380px]")} />
          <span className="text-[13px] text-faint">{shown.length} of {list.length}</span>
        </div>
        {shown.length ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {["Clipper", "WhatsApp", "UPI", "Accounts", "Campaigns"].map((h) => <TableHead key={h} className={head}>{h}</TableHead>)}
                {["Clips", "Views", "Owed", "Paid"].map((h) => <TableHead key={h} className={cn(head, "text-right")}>{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((c) => (
                <TableRow key={c.id} className="align-top [&>td]:py-3">
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <b className="font-semibold">{c.name || "—"}</b>
                      {!c.email_confirmed && <Chip s="pending">Email not confirmed</Chip>}
                      {!c.profile_complete && <Chip s="draft">No payout profile</Chip>}
                    </div>
                    <div className="text-xs text-faint">{c.email}{c.city ? " · " + c.city : ""}</div>
                  </TableCell>
                  <TableCell>{c.whatsapp ? <a href={waLink(c.whatsapp)} target="_blank" rel="noopener" className={link}>{c.whatsapp}</a> : "—"}</TableCell>
                  <TableCell>{c.upi ? <span className="font-mono text-[13px] select-all">{c.upi}</span> : "—"}</TableCell>
                  <TableCell>
                    {Object.entries(c.handles).filter(([, h]) => h).map(([k, h]) => (
                      <a key={k} href={HANDLE_URL[k]?.(h) ?? "#"} target="_blank" rel="noopener" className={cn("block text-[13px]", link)}><b>{HANDLE_LABEL[k] ?? k}</b> {h}</a>
                    ))}
                    {!Object.values(c.handles).some(Boolean) && "—"}
                  </TableCell>
                  <TableCell className="text-[13px]">{c.campaigns.length ? c.campaigns.map((t, i) => <div key={i}>{t}</div>) : "—"}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {num(c.clips)}
                    {c.pending > 0 && <div className="text-[11px] text-warn">{num(c.pending)} to review</div>}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{num(c.views)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{inr(c.owed)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{inr(c.paid)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Empty title="No one yet">People who sign up on the Earn page show up here with their payout details and accounts.</Empty>
        )}
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- payouts (EADM-PAY)

function Payouts({ o, reload }: { o: Owed | null; reload: () => Promise<unknown> }) {
  if (!o) return <p className="text-dim">Loading…</p>
  const copy = async (upi: string) => {
    try {
      await navigator.clipboard.writeText(upi)
      tell("UPI ID copied.")
    } catch {
      tell("Couldn't copy here. Select the UPI ID and copy it yourself.", "bad") // Q-94: no clipboard on a plain-http address
    }
  }
  const pay = (x: Owed["owed"][number]) => run(async () => {
    const ref = prompt(`Send ${inr(x.amount)} to ${x.name || x.email} from your UPI app first.\n\nThen paste the UTR / transaction reference here:`)
    if (ref === null) return
    const r = await send<{ amount: number; clips: number }>("/api/admin/earn/payouts", { user_id: x.user_id, ref })
    tell(`Recorded ${inr(r.amount)} for ${r.clips} clips.`, "ok")
    await reload()
  })
  const code = "rounded-[5px] bg-muted px-1.5 py-px font-mono text-[13px] select-all"
  return (
    <>
      <Card title="Owed now">
        {o.owed.length ? (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {["Clipper", "UPI ID", "WhatsApp", "Clips", "Views"].map((h) => <TableHead key={h} className={head}>{h}</TableHead>)}
                  <TableHead className={cn(head, "text-right")}>Amount</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.owed.map((x) => (
                  <TableRow key={x.user_id} className="[&>td]:py-3">
                    <TableCell><b className="block font-semibold">{x.name || x.email.split("@")[0]}</b><small className="text-xs text-faint">{x.email}</small></TableCell>
                    <TableCell>
                      <code className={code}>{x.upi || "missing"}</code>{" "}
                      {x.upi && <Button size="sm" className={xs} onClick={() => void copy(x.upi)}>Copy</Button>}
                    </TableCell>
                    <TableCell>{x.whatsapp ? <a href={waLink(x.whatsapp)} target="_blank" rel="noopener" className="underline-offset-2 hover:text-brand-deep hover:underline">{x.whatsapp}</a> : "—"}</TableCell>
                    <TableCell className="font-semibold tabular-nums">{x.clips}</TableCell>
                    <TableCell className="font-semibold tabular-nums">{num(x.views)}</TableCell>
                    <TableCell className="text-right text-base font-semibold tabular-nums">{inr(x.amount)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button size="sm" className={cn(xs, "border-frame bg-frame text-white hover:border-frame-3 hover:bg-frame-3")} onClick={() => pay(x)}>Mark paid</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Note className="mt-4"><span>Send the money from your UPI app first, then press <b>Mark paid</b> and paste the UTR number. The clipper gets a notification.</span></Note>
          </>
        ) : (
          <Empty title="Nobody is owed anything">Approved clips show up here.</Empty>
        )}
      </Card>
      <Card title="Sent">
        {o.payouts.length ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {["Date", "Clipper", "UPI", "Clips", "UTR / reference"].map((h) => <TableHead key={h} className={head}>{h}</TableHead>)}
                <TableHead className={cn(head, "text-right")}>Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {o.payouts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{new Date(p.created_at * 1000).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</TableCell>
                  <TableCell><b className="font-semibold">{p.name || p.email}</b></TableCell>
                  <TableCell><code className={code}>{p.upi}</code></TableCell>
                  <TableCell>{p.clips}</TableCell>
                  <TableCell>{p.ref || "—"}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{inr(p.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Empty title="No payouts yet" />
        )}
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- settings (EADM-SET)

function Settings({ s, mail, reload }: { s: Summary["settings"]; mail: boolean | null; reload: () => Promise<unknown> }) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = e.currentTarget, key = String(new FormData(f).get("key") || "").trim()
    run(async () => {
      await send("/api/admin/earn/settings", { youtube_key: key }, "PUT")
      tell(key ? "Key works and is saved." : "Key removed.", key ? "ok" : "") // Q-86: an empty Save removes the key
      f.reset()
      await reload()
    })
  }
  const remove = () => run(async () => {
    await send("/api/admin/earn/settings", { youtube_key: "" }, "PUT")
    tell("Key removed.")
    await reload()
  })
  const code = "rounded-[5px] bg-muted px-1.5 py-px text-[13px]"
  return (
    <>
      <Card title="YouTube API key" className="max-w-[720px]">
        <p className="text-dim">
          With a key, every YouTube Short that's sent in is checked automatically: whose channel it's on, when it was posted, whether the caption has the required tag, and
          its views (refreshed every few hours). Without one, YouTube views are typed in by hand like the others.
        </p>
        {s.youtube_ready ? (
          <Note className="mt-4">A key is set ({s.youtube_hint}){s.youtube_from_env ? ", read from .env" : ""}. Views refresh by themselves.</Note>
        ) : (
          <Note warn className="mt-4">No key yet.</Note>
        )}
        <form onSubmit={save} className="mt-4 flex flex-wrap gap-2">
          <input name="key" placeholder="AIza…" autoComplete="off" aria-label="YouTube API key" className={cn(field, "min-w-[200px] flex-1")} />
          <Button variant="primary" type="submit">Save and test</Button>
          {s.youtube_ready && !s.youtube_from_env && <Button type="button" onClick={remove}>Remove</Button>}
        </form>
        <ol className="mt-2.5 grid list-decimal gap-1.5 pl-4.5 text-dim">
          <li>Open <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener" className="text-brand-deep underline underline-offset-2">YouTube Data API v3</a> in Google Cloud and press <b>Enable</b>.</li>
          <li>Go to <b>APIs &amp; Services → Credentials → Create credentials → API key</b>.</li>
          <li>Restrict the key to <b>YouTube Data API v3</b>, then paste it above. The free quota covers about 500,000 view checks a day.</li>
        </ol>
      </Card>
      <Card title="Email confirmation (sign-up codes)" className="max-w-[720px]">
        <p className="text-dim">
          Clippers must confirm their email before they can join or send clips. Emails are sent through SMTP: set <code className={code}>CLIPCREST_SMTP_HOST</code>,{" "}
          <code className={code}>CLIPCREST_SMTP_USER</code>, <code className={code}>CLIPCREST_SMTP_PASSWORD</code>, <code className={code}>CLIPCREST_MAIL_FROM</code> and{" "}
          <code className={code}>CLIPCREST_VERIFY_EMAIL=1</code> in <code className={code}>.env</code>. Brevo, Resend or a Gmail app password all work. Sign in with
          Google needs no email confirmation.
        </p>
        {/* shown once the server has said (Q-91: it used to show the warning first, then flip) */}
        {mail !== null && (
          <Note warn={!mail} className="mt-4">{mail ? "Email sending is set up." : "Email sending isn't set up yet, so confirmation emails can't go out."}</Note>
        )}
      </Card>
    </>
  )
}
