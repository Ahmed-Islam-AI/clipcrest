import type { ReactNode } from "react"
import { cn } from "cn"
import { LockIcon } from "lucide-react"
import { isLocked, stateOf, type Campaign } from "./data"
import { PLAT, date, inr, inr2, num, until } from "./format"
import { useGrow, useMinute } from "./motion"

// Campaign cards (EARN-LIST) and the cover both the cards and the campaign sheet use (EARN-CAMP-04).

function Tag({ tone = "light", children }: { tone?: "light" | "live" | "dark" | "off"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "live" && "bg-frame text-brand",
        tone === "dark" && "bg-frame/85 text-white",
        tone === "off" && "bg-muted text-dim",
        tone === "light" && "bg-background text-foreground",
      )}
    >
      {tone === "live" && <i className="size-1.5 animate-live rounded-full bg-brand" />}
      {children}
    </span>
  )
}

/** The picture at the top: the uploaded cover, a lock for campaigns not open yet, or the creator's initials on the
 *  campaign's accent colour. Tags for the state, the category and "Joined" sit on top (EARN-LIST-03..05). */
export function Cover({ c, wide }: { c: Campaign; wide?: boolean }) {
  const st = stateOf(c)
  const name = c.creator_name || c.title
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
  const art = cn("absolute inset-0 size-full", isLocked(c) && "saturate-[.55] brightness-[.8]")
  const gen = "flex flex-col items-center justify-center gap-0.5 bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--frame)_7%,transparent)_0_2px,transparent_2px_14px)] text-frame"
  return (
    <span className={cn("relative block overflow-hidden bg-frame", wide ? "aspect-[16/6]" : "aspect-[16/8.4]")}>
      {c.cover ? (
        <img src={c.cover} alt="" className={cn(art, "object-cover")} />
      ) : isLocked(c) ? (
        <span className={cn(art, gen, "gap-2.5")} style={{ backgroundColor: c.accent }}>
          <LockIcon aria-hidden className="size-14 opacity-85" />
          <span className="font-mono text-xs tracking-[.08em] uppercase opacity-70">{st === "soon" ? "Revealing soon" : "Opens " + date(c.starts_at)}</span>
        </span>
      ) : (
        <span className={cn(art, gen)} style={{ backgroundColor: c.accent }}>
          <span className="text-[72px] leading-none font-extrabold tracking-[-0.07em]">{initials}</span>
          <span className="font-mono text-xs tracking-[.08em] uppercase opacity-70">{name}</span>
        </span>
      )}
      <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
        {st === "open" ? <Tag tone="live">LIVE</Tag>
          : st === "soon" ? <Tag tone="dark">🔒 Coming soon</Tag>
            : st === "starts" ? <Tag tone="dark">🔒 Opens {date(c.starts_at)}</Tag>
              : st === "paused" ? <Tag tone="off">Paused</Tag>
                : st === "full" ? <Tag tone="off">Budget used up</Tag>
                  : <Tag tone="off">Ended</Tag>}
        {c.category && <Tag tone="dark">{c.category}</Tag>}
        {c.member && <Tag>✓ Joined</Tag>}
      </span>
    </span>
  )
}

/** How much budget is left, as a bar. On the cards it fills in when drawn (EARN-LIST-08); in the sheet it does not. */
export function Budget({ c, total, grow }: { c: Campaign; total: ReactNode; grow?: boolean }) {
  const target = Math.max(1.5, 100 - c.used_pct)
  const animated = useGrow(target)
  return (
    <span className="block">
      <span className="mb-1.5 flex justify-between text-[13px] text-dim">
        <span><b className="font-semibold text-foreground">{inr(c.remaining)}</b> left</span>
        <span>{total}</span>
      </span>
      <span className="block h-2 overflow-hidden rounded-full border border-line bg-muted">
        <i className="e-bar block h-full rounded-full bg-brand" style={{ width: (grow ? animated : target) + "%" }} />
      </span>
    </span>
  )
}

export function Platforms({ c }: { c: Campaign }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {c.platforms.map((p) => (
        <span key={p} className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.25 py-1 text-xs font-semibold text-dim">
          <i className="inline-block size-1.75 rounded-[2px]" style={{ background: PLAT[p]?.[1] }} />
          {PLAT[p]?.[0] ?? p}
        </span>
      ))}
    </span>
  )
}

function stateLine(c: Campaign) {
  const st = stateOf(c)
  return st === "open" ? until(c.ends_at) || "Open now"
    : st === "soon" ? "🔒 Coming soon" : st === "starts" ? "🔒 Opens " + date(c.starts_at)
      : st === "paused" ? "Paused" : st === "full" ? "Budget used up" : "Ended"
}

/** One campaign. A button that opens the campaign sheet; inside it only inline elements, so the HTML is valid (Q-41). */
function CampaignCard({ c, onOpen }: { c: Campaign; onOpen: (slug: string) => void }) {
  return (
    <button
      type="button"
      data-reveal=""
      onClick={() => onOpen(c.slug)}
      className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-background text-left transition-colors outline-none hover:border-line-2 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Cover c={c} />
      <span className="flex flex-1 flex-col gap-3 px-4.5 pt-4.5 pb-4">
        <span className="block">
          <span className="block text-[13px] text-faint">{c.creator_name || "ClipCrest campaign"}</span>
          <span className="mt-0.5 block text-xl leading-[1.15] font-semibold tracking-[-0.03em]">{c.title}</span>
        </span>
        {c.tagline && <span className="line-clamp-2 text-sm text-dim">{c.tagline}</span>}
        <span className="flex items-baseline gap-1.5">
          {c.rate_per_1k ? (
            <>
              <b className="text-[28px] leading-none font-bold tracking-[-0.04em]">{inr2(c.rate_per_1k)}</b>
              <span className="text-[13px] text-dim">per 1,000 views{c.max_per_clip ? ` · up to ${inr(c.max_per_clip)} a clip` : ""}</span>
            </>
          ) : (
            <>
              <b className="text-[28px] leading-none font-bold tracking-[-0.04em]">Soon</b>
              <span className="text-[13px] text-dim">rate announced when it opens</span>
            </>
          )}
        </span>
        {c.budget > 0 && <Budget c={c} total={`of ${inr(c.budget)}`} grow />}
        <Platforms c={c} />
      </span>
      <span className="flex items-center justify-between gap-3 border-t border-line px-4.5 py-3 text-[13px] text-dim">
        <span><b className="font-semibold text-foreground">{num(c.clippers)}</b> clippers · <b className="font-semibold text-foreground">{num(c.clips)}</b> clips</span>
        <span className={cn(isLocked(c) && "font-semibold text-foreground")}>{stateLine(c)}</span>
      </span>
    </button>
  )
}

/** The cards in the server's order (open first), or the "on its way" note when there are none (EARN-LIST-02, -12). */
export function CampaignList({ campaigns, onOpen }: { campaigns: Campaign[]; onOpen: (slug: string) => void }) {
  useMinute() // the "left" times keep counting down
  if (!campaigns.length)
    return (
      <Empty title="The next campaign is on its way" className="mt-9">
        Create your account now and set up your payout profile, so you can join the moment it opens.
      </Empty>
    )
  return (
    <div className="mt-9 grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-4.5 max-[560px]:grid-cols-1">
      {campaigns.map((c) => <CampaignCard key={c.id} c={c} onOpen={onOpen} />)}
    </div>
  )
}

/** The dashed box for an empty list: a bold line, then a sentence. */
export function Empty({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-xl border border-dashed border-line-2 px-6 py-12 text-center text-dim", className)}>
      <b className="mb-1.5 block text-lg font-semibold text-foreground">{title}</b>
      {children}
    </div>
  )
}
