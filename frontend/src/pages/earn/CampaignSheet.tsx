import { useState, type ReactNode, type RefObject } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRightIcon, CheckIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Budget, Cover } from "./Campaigns"
import { api, campaignQuery, signupHref, stateOf, toast, type Campaign, type Me, type User } from "./data"
import { date, inr, inr2, num, payFor, platName, safeUrl, short } from "./format"

// One campaign in a panel from the right (EARN-CAMP-01..17, EARN-JOIN-01..02). It is a real dialog: focus moves in
// and comes back, the page behind is locked, and Escape, the backdrop and "Close" all close it (Q-43).

type Props = {
  sheet: { slug: string; open: boolean } | null
  user: User | null
  me: Me | undefined
  accounts: boolean | undefined
  onClose: () => void
  /** Runs once the sheet has gone, instead of putting focus back where it was. */
  afterCloseRef: RefObject<(() => void) | null>
  onProfileFirst: () => void
  onSubmitFor: (id: string) => void
  refresh: () => Promise<unknown>
}

export function CampaignSheet({ sheet, afterCloseRef, onClose, ...rest }: Props) {
  const { data: c } = useQuery({ ...campaignQuery(sheet?.slug ?? ""), enabled: !!sheet })
  return (
    <Sheet open={!!sheet?.open && !!c} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          const then = afterCloseRef.current
          afterCloseRef.current = null
          if (!then) return
          e.preventDefault()
          setTimeout(then)
        }}
        className="w-full! max-w-[920px]! gap-0 overflow-y-auto border-l-0 [&>*]:shrink-0"
      >
        {c && <Body c={c} onClose={onClose} {...rest} />}
      </SheetContent>
    </Sheet>
  )
}

function Body({ c, user, me, accounts, onClose, onProfileFirst, onSubmitFor, refresh }: Omit<Props, "sheet" | "afterCloseRef"> & { c: Campaign }) {
  const [joining, setJoining] = useState(false)
  const back = "/earn#c=" + c.slug
  const example = c.rate_per_1k ? payFor(50000, c) : 0 // with the minimum views, like the calculator (Q-37)

  const join = async () => {
    setJoining(true)
    try {
      const j = await api<Campaign>(`/api/earn/campaigns/${encodeURIComponent(c.slug)}/join`, { method: "POST" })
      toast(`You're in. Welcome to ${j.title}.`, "ok")
      await refresh() // the sheet, the card and the dashboard all load again
    } catch (e) {
      toast((e as Error).message, "bad")
    }
    setJoining(false)
  }

  const st = stateOf(c)
  const arrow = <ArrowRightIcon aria-hidden />
  let cta: ReactNode
  if (st === "soon")
    cta = user ? (
      <>
        <Button size="lg" disabled>🔒 Coming soon</Button>
        <p className="text-center text-[13px] text-dim">Fill in your payout profile now, so you can join the moment it opens.</p>
      </>
    ) : (
      <Button asChild size="lg" variant="primary"><a href={signupHref(back, accounts)}>Sign up now, join when it opens {arrow}</a></Button>
    )
  else if (st === "starts") cta = <Button size="lg" disabled>🔒 Opens {date(c.starts_at)}</Button>
  else if (!c.open) cta = <Button size="lg" disabled>{st === "paused" ? "Paused for now" : st === "full" ? "Budget used up" : "Not taking clips"}</Button>
  else if (!user)
    cta = (
      <>
        <Button asChild size="lg" variant="primary"><a href={signupHref(back, accounts)}>Sign up to join {arrow}</a></Button>
        <Button asChild size="lg"><a href={"/login?next=" + encodeURIComponent(back)}>I have an account</a></Button>
      </>
    )
  else if (c.member) cta = <Button size="lg" variant="primary" onClick={() => onSubmitFor(c.id)}>Send a clip {arrow}</Button>
  else if (!me?.profile.complete) cta = <Button size="lg" variant="primary" onClick={onProfileFirst}>Set up payout profile</Button>
  else cta = <Button size="lg" variant="primary" disabled={joining} onClick={join}>Join campaign {arrow}</Button>

  return (
    <>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-background px-5.5 py-3.5">
        <span className="font-mono text-xs tracking-[.06em] text-faint uppercase">Campaign</span>
        <Button size="sm" onClick={onClose}>Close</Button>
      </div>
      <Cover c={c} wide />
      <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-7 px-7 pt-6.5 pb-10 max-[980px]:grid-cols-1 max-[560px]:px-4.5">
        <div className="min-w-0">
          <div className="text-sm text-faint">
            {c.creator_url ? (
              <a href={safeUrl(c.creator_url)} target="_blank" rel="noopener" className="rounded-sm underline-offset-3 hover:text-brand-deep hover:underline">{c.creator_name}</a>
            ) : c.creator_name}
          </div>
          <SheetTitle className="mt-1 text-[clamp(26px,3vw,36px)] leading-[1.05] font-semibold tracking-[-0.04em]">{c.title}</SheetTitle>
          {c.tagline && <p className="mt-3 text-base text-dim">{c.tagline}</p>}
          {c.brief && <div className="mt-4 text-[15px] whitespace-pre-line">{c.brief}</div>}
          {c.rules.length > 0 && (
            <>
              <H4>Clip rules</H4>
              <ul className="grid gap-2">
                {c.rules.map((r, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-[15px]">
                    <span className="mt-px grid size-5 shrink-0 place-items-center rounded-md bg-brand-soft text-brand-deep"><CheckIcon aria-hidden className="size-3" strokeWidth={3} /></span>
                    {r}
                  </li>
                ))}
              </ul>
            </>
          )}
          {c.required_tag && (
            <>
              <H4>Required in your caption</H4>
              <div className="flex flex-wrap items-start gap-2.5 rounded-lg bg-brand-soft px-3.5 py-3 text-sm text-brand-deep">
                <b className="font-semibold">{c.required_tag}</b>
                <span>Checked automatically on YouTube, and by hand on the others.</span>
              </div>
            </>
          )}
          <H4>Streams and footage to clip</H4>
          {c.sources ? (
            c.sources.length ? (
              <div className="flex flex-col gap-1.5">
                {c.sources.map((s, i) => (
                  <a key={i} href={safeUrl(s)} target="_blank" rel="noopener" className="truncate rounded-lg border border-line px-3 py-2.5 text-sm transition-colors hover:border-brand-deep hover:text-brand-deep">
                    ↗ {s}
                  </a>
                ))}
              </div>
            ) : <Locked>Links will be posted here.</Locked>
          ) : <Locked>🔒 Join the campaign to see which streams and videos to clip.</Locked>}
          <H4>Top clippers in this campaign</H4>
          {c.leaderboard?.length ? (
            <div className="flex flex-col">
              {c.leaderboard.map((r, i) => (
                <div key={i} className="flex justify-between gap-3 border-b border-line py-2 text-sm last:border-b-0">
                  <span>{i + 1}. {r.name}</span>
                  <span className="font-semibold tabular-nums">{short(r.views)} views · {inr(r.earned)}</span>
                </div>
              ))}
            </div>
          ) : <Locked>No clips yet. Yours could be first.</Locked>}
        </div>

        <aside className="sticky top-18 flex flex-col gap-3.5 self-start rounded-xl border border-line p-5 max-[980px]:static max-[980px]:-order-1">
          {c.rate_per_1k ? (
            <div><div className="text-[40px] leading-none font-bold tracking-[-0.05em]">{inr2(c.rate_per_1k)}</div><div className="mt-1 text-sm text-dim">per 1,000 views</div></div>
          ) : (
            <div><div className="text-[40px] leading-none font-bold tracking-[-0.05em]">Soon</div><div className="mt-1 text-sm text-dim">The rate and budget are announced when it opens.</div></div>
          )}
          {c.budget > 0 && <Budget c={c} total={inr(c.budget)} />}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm [&_dd]:text-right [&_dd]:font-semibold [&_dt]:text-dim">
            <dt>Platforms</dt><dd>{c.platforms.map(platName).join(", ")}</dd>
            {c.min_views > 0 && <><dt>Minimum views</dt><dd>{num(c.min_views)}</dd></>}
            {c.max_per_clip > 0 && <><dt>Most per clip</dt><dd>{inr(c.max_per_clip)}</dd></>}
            <dt>Views counted</dt><dd>{c.hold_days} days after posting</dd>
            {c.starts_at ? <><dt>Starts</dt><dd>{date(c.starts_at)}</dd></> : null}
            {c.ends_at ? <><dt>Ends</dt><dd>{date(c.ends_at)}</dd></> : null}
            <dt>Clippers</dt><dd>{num(c.clippers)}</dd>
          </dl>
          {example > 0 && (
            <div className="rounded-lg bg-brand-soft px-3.5 py-3 text-[13px] text-brand-deep">
              <span>A clip with 50,000 views earns <b className="font-semibold">{inr2(example)}</b>.</span>
            </div>
          )}
          <div className="grid gap-2">{cta}</div>
        </aside>
      </div>
    </>
  )
}

const H4 = ({ children }: { children: ReactNode }) => <h3 className="mt-6.5 mb-2.5 text-[15px] font-semibold">{children}</h3>
const Locked = ({ children }: { children: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-line-2 p-3.5 text-sm text-dim">{children}</div>
)
