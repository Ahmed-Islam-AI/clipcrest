import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { cn } from "cn"
import { ArrowRightIcon, DownloadIcon, MenuIcon, PlusIcon, XIcon } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { usePublic, year } from "@/components/site/site"
import { Button } from "@/components/ui/button"
import { CampaignList, Empty } from "./Campaigns"
import { CampaignSheet } from "./CampaignSheet"
import { Dashboard, type Tab } from "./Dashboard"
import { campaignQuery, signupHref, toast, useEarn, useRefresh, type Campaign, type Overview, type User } from "./data"
import { calc, inr, inr2, num, payFor, safeDecode, short, sliderViews } from "./format"
import { GradientAscii } from "@/components/brand/GradientAscii"
import { useCountUp, useGrow, useReveal } from "./motion"

// Earn (web/earn.html, served at /earn, and at / on an Earn-only website): paid clipping campaigns for clippers.
// Every EARN- item in docs/FEATURES.md section 13. The data comes from /api/earn/public/overview and, signed in,
// /api/earn/me; it is loaded once and again after each change made here (Earn never goes through /api/sync).

const wrap = "mx-auto w-full max-w-[1180px] px-6 max-[560px]:px-4"
const vars = (v: Record<string, string | number>) => v as CSSProperties
const newTab = { target: "_blank", rel: "noopener" } as const
const SIGNUP = "/signup?next=%2Fearn%23me"
const LOGIN = "/login?next=%2Fearn"
/** Used by the calculator and the example chip until a campaign with a rate is open. */
const EXAMPLE = { title: "", rate_per_1k: 25, min_views: 1000, max_per_clip: 0, example: true }
/** Buttons on the dark frame: an outline that fills in on hover. */
const onDark = "border-frame-line bg-transparent text-frame-text hover:border-frame-3 hover:bg-frame-2"

type Cta = { href: string; text: string; slug?: string }

export function Earn() {
  const { d, me, user, error, ready } = useEarn()
  const contact = usePublic()?.contact ?? ""
  const qc = useQueryClient()
  const refresh = useRefresh()
  const [tab, setTab] = useState<Tab>("submit")
  const [link, setLink] = useState("") // the clip link in "Send a clip", also filled by #submit=
  const [submitFor, setSubmitFor] = useState("")
  const [sheet, setSheet] = useState<{ slug: string; open: boolean } | null>(null)
  const afterCloseRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (error) toast(error.message, "bad") // EARN-LOAD-05
  }, [error])

  // ---------------------------------------------------------------- the campaign sheet (EARN-CAMP-01, -03)
  const openCampaign = async (slug: string) => {
    try {
      await qc.fetchQuery({ ...campaignQuery(slug), staleTime: 0 })
    } catch (e) {
      toast((e as Error).message, "bad")
      return
    }
    if (location.hash !== "#c=" + slug) history.replaceState(null, "", "#c=" + slug)
    setSheet({ slug, open: true })
  }
  const closeSheet = (then?: () => void) => {
    afterCloseRef.current = then ?? null
    setSheet((s) => s && { ...s, open: false })
    // the address keeps its ?query (Q-53)
    if (location.hash.startsWith("#c=")) history.replaceState(null, "", location.pathname + location.search)
  }
  /** A link to "#c=<slug>" opens the sheet itself, so it works even when the address already says so (Q-54). */
  const campaignLink = (slug?: string) => (e: MouseEvent) => {
    if (!slug) return
    e.preventDefault()
    void openCampaign(slug)
  }

  // ---------------------------------------------------------------- the address (EARN-ROUTE, EARN-SUB-10)
  const route = () => {
    const h = location.hash
    if (h.startsWith("#submit=")) {
      const url = safeDecode(h.slice(8))
      if (!user) {
        location.href = signupHref("/earn" + h, d?.accounts)
        return
      }
      const complete = !!me?.profile.complete
      setTab(complete ? "submit" : "profile")
      setLink(url)
      history.replaceState(null, "", "#me")
      setTimeout(() => {
        scrollToMe()
        const input = document.querySelector<HTMLInputElement>("#subForm [name=url]")
        if (input) input.focus({ preventScroll: true })
        else if (!complete) toast("Set up your payout profile first, then send the clip.")
      })
      return
    }
    if (h.startsWith("#c=")) void openCampaign(safeDecode(h.slice(3)))
    else if (h === "#me" && user) scrollToMe()
  }
  const routeRef = useRef(route)
  useLayoutEffect(() => {
    routeRef.current = route // the address is read with this render's data
  })
  const routed = useRef(false)
  useEffect(() => {
    if (!ready || routed.current) return
    routed.current = true // once, also when React runs effects twice in development
    routeRef.current()
  }, [ready])
  useEffect(() => {
    const f = () => routeRef.current()
    addEventListener("hashchange", f)
    return () => removeEventListener("hashchange", f)
  }, [])

  // ---------------------------------------------------------------- signing out (EARN-HDR-10)
  // With sign-in off there is no one to sign out, so the button is not shown (Q-32).
  const signOut = d?.accounts === false ? undefined : async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" })
    } catch {
      /* the page reloads signed out either way */
    }
    location.href = "/earn"
  }

  // ---------------------------------------------------------------- what the hero and the buttons show
  const camps = d?.campaigns ?? []
  const live = camps.filter((c) => c.open)
  // One featured campaign everywhere: the open one with a rate and the most money left (Q-30).
  const c0 = live.filter((c) => c.rate_per_1k).sort((a, b) => b.remaining - a.remaining)[0]
  const ex = c0 ?? EXAMPLE
  const cta: Cta = ctaFor(user, live, me?.joined)
  const dlMode = !!d && (d.earn_only || d.accounts === false) // download buttons go to the download (EARN-HOW-03)
  const dl = (fallback: string) => (dlMode ? { href: d.download_url, ...newTab } : { href: fallback })

  useReveal(`${ready}|${camps.length}|${d?.leaderboard.length}|${!!user}|${contact}`)

  // ---------------------------------------------------------------- the phone bar (EARN-MOB-01)
  const hero = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLElement>(null)
  const [bar, setBar] = useState(false)
  useEffect(() => {
    const place = () => {
      const pastHero = (hero.current?.getBoundingClientRect().bottom ?? 1) < 0
      const atEnd = (end.current?.getBoundingClientRect().top ?? 1e9) < innerHeight
      setBar(pastHero && !atEnd)
    }
    place()
    addEventListener("scroll", place, { passive: true })
    addEventListener("resize", place)
    return () => {
      removeEventListener("scroll", place)
      removeEventListener("resize", place)
    }
  }, [])

  return (
    <>
      <Header d={d} user={user} onSignOut={signOut} myEarnings={user ? "#me" : null} />
      <main className="overflow-x-clip">
        <Hero ref={hero} d={d} live={live} c0={c0} ex={ex} cta={cta} onCampaign={campaignLink} dl={dl("#download")} />

        {d && user && me && (
          <section id="me" className="scroll-mt-20 border-y border-line bg-muted py-20 max-[560px]:py-14">
            <div className={wrap}>
              <Dashboard
                d={d} user={user} me={me} tab={tab} setTab={setTab} link={link} setLink={setLink}
                submitFor={submitFor} setSubmitFor={setSubmitFor} onOpen={(s) => void openCampaign(s)} onSignOut={signOut} refresh={refresh}
              />
            </div>
          </section>
        )}

        <How d={d} dlMode={dlMode} />

        <section id="campaigns" className="scroll-mt-20 py-20 max-[560px]:py-14">
          <div className={wrap}>
            <Kicker>Live campaigns</Kicker>
            <H2 rest="Start clipping today.">Pick a campaign.</H2>
            <Sub>Each campaign has a fixed budget and a fixed rate. It pays until the budget runs out or the end date arrives, so the clips posted early earn the most.</Sub>
            {d && <CampaignList campaigns={camps} onOpen={(s) => void openCampaign(s)} />}
          </div>
        </section>

        <Calculator ex={ex} cta={cta} onCampaign={campaignLink} />
        <Leaderboard d={d} />
        <Checks />
        <Faq contact={contact} />

        <section id="start" ref={end} className="surface-frame scroll-mt-20 overflow-hidden bg-frame py-24 text-center text-frame-text max-[560px]:py-18">
          <div data-reveal="" className={wrap}>
            <h2 className="text-[clamp(36px,5.4vw,68px)] leading-[1.05] font-semibold tracking-[-0.05em] text-white">
              Your next clip could <Highlight>pay you.</Highlight>
            </h2>
            <p className="mt-3.5 mb-7.5 text-lg text-frame-dim">Free clip maker. Paid campaigns. Money straight to your UPI.</p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button asChild variant="primary" className="h-13.5 rounded-full px-6.5 text-base">
                <a id="finalCta" href={cta.href} onClick={campaignLink(cta.slug)}>{cta.text} <ArrowRightIcon aria-hidden /></a>
              </Button>
              <Button asChild className={cn("h-13.5 rounded-full px-6.5 text-base", onDark)}>
                <a id="finalDl" {...dl("#download")}>Download the clip maker</a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer contact={contact} myEarnings={user ? "#me" : "/login?next=%2Fearn%23me"} />

      <CampaignSheet
        sheet={sheet} user={user} me={me} accounts={d?.accounts} afterCloseRef={afterCloseRef} refresh={refresh}
        onClose={() => closeSheet()}
        onProfileFirst={() => {
          setTab("profile")
          closeSheet(scrollToMe)
        }}
        onSubmitFor={(id) => {
          setSubmitFor(id)
          setTab("submit")
          closeSheet(() => {
            scrollToMe()
            document.querySelector<HTMLInputElement>("#subForm [name=url]")?.focus({ preventScroll: true })
          })
        }}
      />

      {/* the bar that follows the thumb on phones; hidden while the sheet is open (Q-52) */}
      <div
        id="mbar"
        className={cn(
          "fixed inset-x-3 bottom-3 z-40 hidden grid-cols-[1.5fr_1fr] gap-2 rounded-full border border-line-2 bg-background/95 p-1.75 transition-transform duration-250 max-[560px]:grid",
          bar && !sheet?.open ? "show translate-y-0" : "translate-y-[140%]",
        )}
      >
        <Button asChild variant="primary" className="h-11.5 rounded-full text-[15px]">
          <a id="mbarCta" href={cta.href} onClick={campaignLink(cta.slug)}>{cta.text.startsWith("Join ") ? "Join campaign" : cta.text}</a>
        </Button>
        <Button asChild className="h-11.5 rounded-full text-[15px]"><a id="mbarDl" {...dl("#download")}>Download</a></Button>
      </div>
    </>
  )
}

function scrollToMe() {
  document.getElementById("me")?.scrollIntoView()
}

/** Where the four "Start earning" buttons go (EARN-CTA-01, -02). Signed in: to a campaign not joined yet, or to the
 *  dashboard. They follow every change, not only a reload (Q-31). */
function ctaFor(user: User | null, live: Campaign[], joined: string[] = []): Cta {
  if (!user) return { href: SIGNUP, text: "Start earning" }
  if (!live.length || live.some((c) => joined.includes(c.id))) return { href: "#me", text: "My earnings" }
  return { href: "#c=" + live[0].slug, slug: live[0].slug, text: live.length > 1 ? "Join a campaign" : `Join ${live[0].title}` }
}

// ---------------------------------------------------------------- header (EARN-HDR-01..10)

function Header({ d, user, onSignOut, myEarnings }: { d?: Overview; user: User | null; onSignOut?: () => void; myEarnings: string | null }) {
  const [line, setLine] = useState(false)
  const [menu, setMenu] = useState(false)
  const box = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const f = () => setLine(scrollY > 4)
    f()
    addEventListener("scroll", f, { passive: true })
    return () => removeEventListener("scroll", f)
  }, [])
  useEffect(() => {
    if (!menu) return
    // the menu also closes on Escape and on a click anywhere else (Q-43)
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      setMenu(false)
      toggle.current?.focus()
    }
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setMenu(false)
    addEventListener("keydown", key)
    addEventListener("pointerdown", away)
    return () => {
      removeEventListener("keydown", key)
      removeEventListener("pointerdown", away)
    }
  }, [menu])

  const links: [string, string][] = [["How it works", "#how"], ["Campaigns", "#campaigns"], ["Leaderboard", "#leaderboard"], ["FAQ", "#faq"], ["Free clip maker", "/clip-maker"]]
  const plain = "rounded-lg px-3 py-2 text-[15px] font-medium whitespace-nowrap transition-colors hover:bg-muted"
  const pill = "h-10 rounded-full px-4.5 text-[15px]"
  const app = d?.earn_only && !user?.is_admin ? ["Download clip maker", "#download"] : ["Open ClipCrest", "/app"]

  return (
    <header ref={box} className={cn("sticky top-0 z-30 border-b bg-background transition-colors", line || menu ? "border-line" : "border-transparent")}>
      <div className="mx-auto flex h-15.5 max-w-[1180px] items-center gap-5 px-6 max-[560px]:px-4">
        <a href="/" aria-label="ClipCrest home" className="shrink-0 rounded-md"><Logo className="h-9" /></a>
        <nav aria-label="Sections" className="flex flex-1 justify-center gap-0.5 text-[15px] font-medium max-[980px]:hidden">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="rounded-lg px-3.25 py-2 text-dim transition-colors hover:bg-muted hover:text-foreground">{label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2 max-[980px]:ml-auto">
          {user ? (
            <>
              <a href="#me" className={cn(plain, "max-[560px]:hidden")}>My earnings</a>
              {onSignOut && <button type="button" onClick={onSignOut} className={cn(plain, "cursor-pointer max-[560px]:hidden")}>Sign out</button>}
              <Button asChild variant="primary" className={cn(pill, "max-[560px]:hidden")}><a href={app[1]}>{app[0]}</a></Button>
            </>
          ) : d?.accounts === false ? (
            <Button asChild variant="primary" className={cn(pill, "max-[560px]:hidden")}><a href="/app">Open ClipCrest</a></Button>
          ) : (
            <>
              <a href={LOGIN} className={cn(plain, "max-[560px]:hidden")}>Sign in</a>
              <Button asChild variant="primary" className={cn(pill, "max-[560px]:hidden")}><a href={SIGNUP}>Start earning</a></Button>
            </>
          )}
          <Button
            ref={toggle} variant="secondary" size="icon" aria-label="Menu" aria-expanded={menu} aria-controls="mnav"
            onClick={() => setMenu(!menu)} className="min-[981px]:hidden"
          >
            {menu ? <XIcon /> : <MenuIcon />}
          </Button>
        </div>
      </div>
      <div id="mnav" hidden={!menu} className="border-t border-line bg-background px-5 pt-1.5 pb-4.5 min-[981px]:hidden">
        <nav aria-label="Menu" className="grid">
          {links.map(([label, href]) => (
            <a key={href} href={href} onClick={() => setMenu(false)} className="border-b border-line px-0.5 py-3.5 text-[17px] font-semibold transition-colors hover:text-brand-deep">{label}</a>
          ))}
        </nav>
        <div className="mt-4 grid grid-cols-2 gap-2.5 [&>*]:h-12 [&>*]:rounded-full">
          {user ? (
            <>
              <Button asChild variant="primary"><a href={myEarnings ?? "#me"} onClick={() => setMenu(false)}>My earnings</a></Button>
              {onSignOut && <Button onClick={onSignOut}>Sign out</Button>}
            </>
          ) : (
            <>
              <Button asChild><a href={LOGIN}>Sign in</a></Button>
              <Button asChild variant="primary"><a href={SIGNUP}>Start earning</a></Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

// ---------------------------------------------------------------- hero (EARN-HERO-01..12)

function Hero({ ref, d, live, c0, ex, cta, onCampaign, dl }: {
  ref: Ref<HTMLDivElement>; d?: Overview; live: Campaign[]; c0?: Campaign; ex: Campaign | typeof EXAMPLE; cta: Cta
  onCampaign: (slug?: string) => (e: MouseEvent) => void; dl: { href: string }
}) {
  const o = d?.overview
  const tLive = useCountUp(o?.live_budget ?? 0), tPaid = useCountUp(o?.paid_out ?? 0)
  const tClippers = useCountUp(o?.clippers ?? 0), tViews = useCountUp(o?.views ?? 0)
  const pot = useCountUp(c0 ? o?.live_budget ?? 0 : 0)
  const leftPct = c0?.budget ? Math.max(0, Math.min(100, 100 - c0.used_pct)) : 100
  const potBar = useGrow(c0 ? Math.max(2, leftPct) : 0, 200)

  // The pill names the featured campaign, or one coming soon. With neither it is not shown: it no longer says
  // campaigns are open when none are (Q-28). While loading it keeps its place without saying anything.
  const soon = d?.campaigns.find((c) => c.state === "soon" || c.state === "starts")
  const featured = c0 ?? live[0]
  const pill = featured ? ["LIVE", `${featured.title}: ${inr2(featured.rate_per_1k)} per 1K views`, featured.slug]
    : soon ? ["SOON", `Coming soon: ${soon.title}`, soon.slug]
      : !d ? ["LIVE", "Paid clipping campaigns are open", ""] : null

  const max = c0?.max_per_clip
  const chip = max
    ? ["One clip can earn up to", inr(max), `${inr2(c0.rate_per_1k)} per 1K views · ${c0.title}`]
    : ["Example: 100K views", inr(payFor(100000, ex)), `at ${inr2(ex.rate_per_1k)} per 1K views` + (ex.title ? ` · ${ex.title}` : "")]
  const notes = c0 ? [...(max ? [`Up to ${inr(max)} a clip`] : []), "No followers needed", "Paid to UPI"] : ["No followers needed", "No editing skills needed", "Paid to UPI"]
  const b = "font-semibold text-frame-text"

  return (
    <div ref={ref} className="surface-frame relative overflow-hidden bg-frame pt-18 text-frame-text max-[560px]:pt-12">
      <GradientAscii dark className="pointer-events-none absolute inset-0 opacity-90 select-none [mask-image:linear-gradient(180deg,transparent,#000_20%,#000_70%,transparent)]" />
      <div className={cn(wrap, "relative z-[2]")}>
        <div className="grid grid-cols-[1.12fr_.88fr] items-center gap-12 max-[980px]:grid-cols-1 max-[980px]:gap-10">
          <div>
            {pill && (
              <a
                id="heroPill" data-reveal="" href={pill[2] ? "#c=" + pill[2] : "#campaigns"} onClick={onCampaign(pill[2] || undefined)}
                aria-hidden={!d || undefined} tabIndex={d ? undefined : -1}
                className={cn("inline-flex max-w-full items-center gap-2.5 rounded-full border border-frame-line bg-frame-2 py-1.5 pr-3.5 pl-2 text-sm text-frame-text transition-colors hover:border-brand/50", !d && "invisible")}
              >
                <b className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-2.25 py-0.5 text-xs font-bold text-brand-ink">
                  <i className="size-1.5 animate-live rounded-full bg-brand-ink" />{pill[0]}
                </b>
                <span className="truncate">{pill[1]}</span>
              </a>
            )}
            <h1 data-reveal="" style={vars({ "--d": ".06s" })} className="mt-5.5 mb-3.5 text-[clamp(32px,3.7vw,52px)] leading-[1.02] font-bold tracking-[-0.05em] text-balance text-white">
              Clip streams for free.<br /><Highlight>Get paid</Highlight> <span className="whitespace-nowrap">for posting them!</span>
            </h1>
            <p data-reveal="" style={vars({ "--d": ".09s" })} className="e-rate mb-4.5 flex flex-wrap items-center gap-y-1.5 text-[17px] text-frame-dim max-[560px]:grid max-[560px]:gap-1 max-[560px]:text-base">
              {c0 ? (
                <>
                  <span><b className="mr-1 font-bold text-brand">{inr2(c0.rate_per_1k)}</b> per 1,000 views</span>
                  {max ? <span>Up to <b className="mx-1 font-bold text-brand">{inr(max)}</b> a clip</span> : null}
                  <span>Paid to your UPI</span>
                </>
              ) : (
                <><span>Paid per 1,000 views</span><span>Straight to your UPI</span></>
              )}
            </p>
            <p data-reveal="" style={vars({ "--d": ".12s" })} className="max-w-[540px] text-lg text-frame-dim">
              {c0 ? (
                <>Our <b className={b}>free AI app</b> turns streams into captioned shorts on <b className={b}>your PC</b>. Post them, send us the link, get paid to <b className={b}>UPI</b>. One clip with <b className={b}>100K views = {inr(payFor(100000, c0))}</b>.</>
              ) : (
                <>Our <b className={b}>free AI clip maker</b> finds the best moments in a stream and adds captions, on <b className={b}>your own PC</b>. Post the clips on <b className={b}>YouTube, Instagram or X</b>, send us the link, and get paid for every <b className={b}>1,000 views</b>, straight to your <b className={b}>UPI</b>.</>
              )}
            </p>
            {c0 && (
              <div id="pot" data-reveal="" style={vars({ "--d": ".15s" })} className="mt-6 max-w-[620px] rounded-[18px] border border-brand/40 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--brand)_12%,transparent),color-mix(in_srgb,var(--brand)_3%,transparent))] px-4.5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-frame-text">Up for grabs right now</span>
                  <b className="text-[clamp(28px,3.4vw,40px)] leading-none font-bold tracking-[-0.04em] text-brand tabular-nums">{inr(pot)}</b>
                </div>
                <div className="mt-3 mb-2.5 h-2 overflow-hidden rounded-full bg-frame-3"><i className="e-bar block h-full rounded-full bg-brand" style={{ width: potBar + "%" }} /></div>
                <div className="flex flex-wrap justify-between gap-2.5 text-[13px] text-frame-dim">
                  <span>{live.length > 1 ? `Across ${live.length} live campaigns` : `${Math.round(leftPct)}% of the ${c0.title} budget still left`}</span>
                  <span className="inline-flex items-center gap-1.75 font-medium text-frame-text"><i className="size-1.75 animate-live rounded-full bg-brand" />Clips posted early earn the most</span>
                </div>
              </div>
            )}
            <div data-reveal="" style={vars({ "--d": ".18s" })} className="mt-7 grid max-w-[620px] grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <Path tag="STEP 1 · FREE" title="Make the clips" text="Download the clip maker. Paste a stream link and get ready-to-post shorts with captions.">
                <Button asChild className={cn("h-12 rounded-full text-[15px]", onDark)}>
                  <a id="heroDl" {...dl}><DownloadIcon aria-hidden />Download free</a>
                </Button>
              </Path>
              <Path earn tag="STEP 2 · EARN" title="Get paid for views" text="Join a campaign, post the clips from your accounts and send the link. Money goes to UPI.">
                <Button asChild variant="primary" className="h-12 rounded-full text-[15px]">
                  <a id="heroCta" href={cta.href} onClick={onCampaign(cta.slug)}>{cta.text} <ArrowRightIcon aria-hidden /></a>
                </Button>
              </Path>
            </div>
            <div id="heroNotes" data-reveal="" style={vars({ "--d": ".22s" })} className="mt-4.5 flex flex-wrap gap-x-4.5 gap-y-2 text-[13px] text-frame-dim">
              {notes.map((n) => <span key={n}><span aria-hidden className="mr-1.5 font-bold text-brand">✓</span>{n}</span>)}
            </div>
          </div>

          <div data-reveal="" style={vars({ "--d": ".2s" })} className="relative flex items-end justify-center gap-3 pt-23 max-[980px]:mx-auto max-[980px]:w-full max-[980px]:max-w-[480px] max-[560px]:gap-2 max-[560px]:pt-6">
            <Reel src="demo-bounce" who="Kai Cenat" what="GTA 6 reaction" />
            <Reel src="demo-hype" who="IShowSpeed" what="on GTA 6" mid />
            <Reel src="demo-clean" who="GTA 6 trailer" what="stream reaction" />
            <div aria-hidden className="absolute top-0 left-0 min-w-[150px] rounded-[14px] border border-frame-line bg-frame-2 px-3.5 py-3 text-[13px] text-frame-dim max-[560px]:hidden">
              {chip[0]}
              <b className="block text-xl font-semibold tracking-[-0.03em] text-brand">{chip[1]}</b>
              <span className="mt-0.5 block text-xs">{chip[2]}</span>
            </div>
            <p className="absolute inset-x-0 -bottom-7.5 text-center text-[11px] text-frame-dim">Example clips made with our clip maker, credited to the creators.</p>
          </div>
        </div>

        <div data-reveal="" style={vars({ "--d": ".24s" })} className="mt-14 grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-frame-line bg-frame-line max-[980px]:grid-cols-2">
          {([[inr(tLive), "budget open right now", true], [inr(tPaid), "paid out to clippers"], [num(Math.round(tClippers)), "clippers in campaigns"], [short(Math.round(tViews)), "views counted"]] as const).map(([v, label, hi]) => (
            <div key={label} className="bg-frame px-5.5 py-5">
              <b className={cn("block text-[clamp(24px,2.6vw,34px)] leading-[1.1] font-semibold tracking-[-0.04em] tabular-nums", hi ? "text-brand" : "text-white")}>{v}</b>
              <span className="text-[13px] text-frame-dim">{label}</span>
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="relative z-[2] mt-14 overflow-hidden border-t border-frame-line py-4">
        <div className="e-marq flex w-max gap-14 text-base font-semibold whitespace-nowrap text-frame-dim [&_b]:text-brand">
          {[0, 1].map((i) => (
            <span key={i} className="flex gap-14">
              <span>Paid per <b>1,000 views</b></span><span>Payouts to <b>UPI</b></span><span>No followers needed</span>
              <span>YouTube · Instagram · X · TikTok</span><span>Every clip <b>cross-checked</b></span><span>Make clips <b>free</b> with ClipCrest</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function Path({ tag, title, text, earn, children }: { tag: string; title: string; text: string; earn?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-[18px] border px-4.5 pt-4.5 pb-4", earn ? "border-brand/55 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--brand)_10%,var(--frame-2)),var(--frame-2))]" : "border-frame-line bg-frame-2")}>
      <span className="text-[11px] font-bold tracking-[.08em] text-brand">{tag}</span>
      <h3 className="text-xl leading-[1.2] font-semibold tracking-[-0.025em] text-white">{title}</h3>
      <p className="mb-1.5 flex-1 text-sm text-frame-dim">{text}</p>
      {children}
    </div>
  )
}

function Reel({ src, who, what, mid }: { src: string; who: string; what: string; mid?: boolean }) {
  return (
    <figure className={cn("m-0", mid ? "w-[37%] max-w-[200px] -translate-y-5.5 max-[560px]:-translate-y-3.5" : "w-[30%] max-w-[160px]")}>
      <div className="aspect-[9/16] overflow-hidden rounded-[22px] border-6 border-frame-2 bg-frame-2 max-[560px]:rounded-2xl max-[560px]:border-4">
        <video src={`/brand/${src}.mp4`} poster={`/brand/${src}.jpg`} autoPlay muted loop playsInline preload="metadata" className="block size-full object-cover" />
      </div>
      <figcaption className="mt-2.5 text-center text-xs leading-[1.35] text-frame-dim"><b className="block text-[13px] font-semibold text-white">{who}</b>{what}</figcaption>
    </figure>
  )
}

function Highlight({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-[.16em] bg-brand px-[.14em] leading-[1.02] text-brand-ink">{children}</span>
}

// ---------------------------------------------------------------- section headings

function Kicker({ dark, children }: { dark?: boolean; children: ReactNode }) {
  return (
    <p data-reveal="" className={cn("mb-2.5 flex items-center gap-2 text-sm font-semibold", dark ? "text-brand" : "text-brand-deep")}>
      <i aria-hidden className="size-1.5 rounded-full bg-brand" />{children}
    </p>
  )
}
const h2 = "text-[clamp(28px,3.4vw,42px)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance"
function H2({ rest, dark, children }: { rest?: string; dark?: boolean; children: ReactNode }) {
  return (
    <h2 data-reveal="" className={cn(h2, dark && "text-white")}>
      {children}{rest && <> <span className={dark ? "text-brand" : "text-faint"}>{rest}</span></>}
    </h2>
  )
}
function Sub({ dark, children }: { dark?: boolean; children: ReactNode }) {
  return <p data-reveal="" className={cn("mt-3 max-w-[620px] text-base", dark ? "text-frame-dim" : "text-dim")}>{children}</p>
}

// ---------------------------------------------------------------- how it works and the download (EARN-HOW-01..04)

const STEPS: [string, string][] = [
  ["Get the free clip maker", "Download it on your PC. Paste a stream link and it hands you vertical clips with captions and a hook. No editing needed."],
  ["Join a campaign", "Sign up here, add your UPI ID and your account handles, then pick a campaign. It tells you which streams to clip."],
  ["Post from your accounts", "Post the clips on your YouTube, Instagram or X with the campaign's tag in the caption."],
  ["Send the link, get paid", "Paste each clip link here. We check it, count the views and send the money to your UPI."],
]

function How({ d, dlMode }: { d?: Overview; dlMode: boolean }) {
  const help = (e: MouseEvent) => {
    e.preventDefault()
    if (d?.download_url) window.open(d.download_url, "_blank", "noopener")
    toast("The setup guide is in the same folder as the download. Windows: unzip to C:\\clipcrest and double-click Start-ClipCrest-Windows.bat.")
  }
  return (
    <section id="how" className="scroll-mt-20 py-20 max-[560px]:py-14">
      <div className={wrap}>
        <Kicker>How it works</Kicker>
        <H2 rest="Four steps.">From a stream to money in your UPI.</H2>
        <div className="mt-10 grid grid-cols-4 gap-3.5 max-[980px]:grid-cols-2 max-[560px]:grid-cols-1">
          {STEPS.map(([title, text], i) => (
            <div key={title} data-reveal="" style={vars({ "--d": i * 0.05 + "s" })} className="rounded-xl border border-line bg-background p-5.5 max-[560px]:grid max-[560px]:grid-cols-[40px_1fr] max-[560px]:gap-x-3 max-[560px]:p-4.5">
              <div className="grid size-8.5 place-items-center rounded-[10px] bg-brand-soft text-[15px] font-bold text-brand-deep max-[560px]:row-span-2">{i + 1}</div>
              <h3 className="mt-4 mb-1.5 text-lg font-semibold tracking-[-0.02em] max-[560px]:mt-0.5 max-[560px]:mb-1">{title}</h3>
              <p className="text-sm text-dim">{text}</p>
            </div>
          ))}
        </div>
        <div id="download" data-reveal="" className="mt-4.5 flex scroll-mt-20 flex-wrap items-center justify-between gap-6 rounded-xl border border-brand-line bg-brand-soft px-7 py-6.5 max-[560px]:px-5">
          <div>
            <h3 className="text-xl font-semibold tracking-[-0.03em]">Don't have an editor? ClipCrest makes the clips for you.</h3>
            <p className="mt-1 max-w-[640px] text-[15px] text-brand-deep">Paste the creator's stream link and ClipCrest finds the best moments and gives you captioned vertical clips with hooks, ready to post. Free.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="lg" className="surface-frame border-frame bg-frame text-white hover:border-frame-3 hover:bg-frame-3">
              {dlMode ? <a id="dlBtn" href={d!.download_url} {...newTab}>Download free</a> : <a id="dlBtn" href="/app">{d ? "Open the clip maker" : "Download free"}</a>}
            </Button>
            {(!d || dlMode) && <Button asChild size="lg"><a id="dlHelp" href="#" onClick={help}>How to install</a></Button>}
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- calculator (EARN-CALC-01..08)

function Calculator({ ex, cta, onCampaign }: { ex: Campaign | typeof EXAMPLE; cta: Cta; onCampaign: (slug?: string) => (e: MouseEvent) => void }) {
  const [v, setV] = useState(56.6)
  const [n, setN] = useState(5)
  const views = sliderViews(v)
  const { one, month } = calc(views, n, ex)
  const real = !("example" in ex)
  const fine = (real ? `${inr2(ex.rate_per_1k)} per 1,000 views` + (ex.max_per_clip ? `, up to ${inr(ex.max_per_clip)} a clip` : "") + (ex.min_views ? `, from ${num(ex.min_views)} views` : "") + ". " : "")
    + "An estimate: what you're paid depends on the real views each clip gets."
  const label = "mb-3 flex items-baseline justify-between text-[15px] text-frame-dim [&_b]:text-[22px] [&_b]:font-semibold [&_b]:tracking-[-0.03em] [&_b]:text-white"
  return (
    <section id="calc" className="scroll-mt-20 pb-20 max-[560px]:pb-14">
      <div className={wrap}>
        <div data-reveal="" className="surface-frame grid grid-cols-[1.15fr_.85fr] gap-7 rounded-[28px] bg-frame p-9 text-frame-text max-[980px]:grid-cols-1 max-[980px]:p-7 max-[560px]:rounded-[22px] max-[560px]:p-5.5">
          <div>
            <p className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-brand"><i aria-hidden className="size-1.5 rounded-full bg-brand" />Earnings calculator</p>
            <h2 className={cn(h2, "text-white")}>What could your clips make?</h2>
            <p className="mt-2.5 mb-6.5 text-frame-dim">Slide to see it. Worked out with <b className="font-semibold text-frame-text">{real ? `the ${ex.title} rate` : "an example rate of ₹25 per 1,000 views"}</b>.</p>
            <label className="mt-5.5 block">
              <span className={label}>Views on one clip <b>{short(views)}</b></span>
              <input type="range" className="e-range" min={0} max={100} step={0.1} value={v} onChange={(e) => setV(+e.target.value)} aria-label="Views on one clip" />
            </label>
            <label className="mt-5.5 block">
              <span className={label}>Clips you post a week <b>{n}</b></span>
              <input type="range" className="e-range" min={1} max={30} value={n} onChange={(e) => setN(+e.target.value)} aria-label="Clips a week" />
            </label>
          </div>
          <div className="flex flex-col justify-center gap-3.5 rounded-[22px] border border-frame-line bg-frame-2 p-6 max-[560px]:p-4.5">
            <div><span className="block text-sm text-frame-dim">One clip earns</span><b className="block text-[34px] leading-[1.15] font-semibold tracking-[-0.04em] text-white tabular-nums">{inr(one)}</b></div>
            <div><span className="block text-sm text-frame-dim">In a month, about</span><b className="block text-[clamp(40px,5vw,56px)] leading-[1.15] font-semibold tracking-[-0.04em] text-brand tabular-nums">{inr(month)}</b></div>
            <p className="text-xs text-frame-dim">{fine}</p>
            <Button asChild variant="primary" className="h-13 rounded-full text-base">
              <a id="calcCta" href={cta.href} onClick={onCampaign(cta.slug)}>{cta.text} <ArrowRightIcon aria-hidden /></a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- leaderboard (EARN-LB-01..04)

function Leaderboard({ d }: { d?: Overview }) {
  const lb = d?.leaderboard ?? []
  const row = "grid grid-cols-[56px_1fr_120px_120px_120px] items-center gap-2 border-b border-line px-5 py-3.5 text-[15px] last:border-b-0 max-[980px]:grid-cols-[44px_1fr_90px_100px] max-[560px]:grid-cols-[36px_1fr_90px] max-[560px]:px-4"
  return (
    <section id="leaderboard" className="scroll-mt-20 py-20 max-[560px]:py-14">
      <div className={wrap}>
        <Kicker>Leaderboard</Kicker>
        <H2 rest="across every campaign.">Top clippers</H2>
        <Sub>Ranked by views. Your name shows up here once your first clip is counted.</Sub>
        {d && (lb.length ? (
          <div data-reveal="" className="mt-9 overflow-hidden rounded-xl border border-line">
            <div className={cn(row, "bg-muted py-3 text-xs text-faint")}>
              <span>#</span><span>Clipper</span><span className="text-right max-[560px]:hidden">Clips</span><span className="text-right">Views</span><span className="text-right max-[980px]:hidden">Earned</span>
            </div>
            {lb.map((r, i) => (
              <div key={i} className={row}>
                <span className={cn("font-bold", i ? "text-faint" : "grid size-7.5 place-items-center rounded-[9px] bg-brand text-brand-ink")}>{i + 1}</span>
                <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                  <i aria-hidden className="grid size-7.5 shrink-0 place-items-center rounded-[9px] bg-muted text-[13px] font-bold text-dim not-italic">{(r.name[0] || "?").toUpperCase()}</i>
                  <span className="truncate">{r.name}</span>
                </span>
                <span className="text-right font-semibold tabular-nums max-[560px]:hidden">{num(r.clips)}</span>
                <span className="text-right font-semibold tabular-nums">{short(r.views)}</span>
                <span className="text-right font-semibold tabular-nums max-[980px]:hidden">{inr(r.earned)}</span>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="No one's on the board yet" className="mt-9">The first clipper to send in a clip takes the top spot.</Empty>
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- how we verify (EARN-INFO-01)

const CHECKS: [string, string][] = [
  ["It's your account", "The clip's channel or handle has to match the account in your profile. Someone else's clip is refused instantly."],
  ["Posted during the campaign", "The posting time is read from the platform. Clips posted before the campaign started don't count."],
  ["Credit in the caption", "If the campaign asks for a tag like @creator, it's checked in your caption and description."],
  ["Never paid twice", "Each clip can be sent in once. The same link in another form, or from another account, is refused."],
  ["Real views, counted later", "Views are counted a few days after you post (usually 7). YouTube is counted for you; for Instagram and X you add a screenshot of your views."],
]

function Checks() {
  return (
    <section id="checks" className="surface-frame scroll-mt-20 bg-frame py-20 text-frame-text max-[560px]:py-14">
      <div className={wrap}>
        <Kicker dark>How we verify</Kicker>
        <H2 dark rest="Honest clippers get paid fast.">Every clip is cross-checked.</H2>
        <Sub dark>Links are checked the moment you send them, and again when the views are counted. Botting and reuploads are caught here, so there's more budget left for real clips.</Sub>
        <div className="mt-10 grid grid-cols-5 gap-3 max-[980px]:grid-cols-2 max-[560px]:-mx-4 max-[560px]:mt-7 max-[560px]:flex max-[560px]:snap-x max-[560px]:snap-mandatory max-[560px]:overflow-x-auto max-[560px]:px-4 max-[560px]:pb-2 max-[560px]:[scrollbar-width:none]">
          {CHECKS.map(([title, text], i) => (
            <div key={title} data-reveal="" style={vars({ "--d": i * 0.05 + "s" })} className="rounded-xl border border-frame-line bg-frame-2 p-5 max-[560px]:flex-[0_0_80%] max-[560px]:snap-start">
              <div className="font-mono text-xs text-brand">0{i + 1}</div>
              <h3 className="mt-3.5 mb-1.5 text-[17px] font-semibold tracking-[-0.02em] text-white">{title}</h3>
              <p className="text-sm text-frame-dim">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-2.5 hidden text-[13px] text-frame-dim max-[560px]:block">Swipe for more →</p>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- FAQ (EARN-INFO-02, -03)

const FAQ: [string, string][] = [
  ["Do I need a big following?", "No. Shorts, Reels and X push good clips to people who don't follow you. A strong hook in the first two seconds and posting fast matter far more than followers."],
  ["How much can I earn?", "Each campaign shows its rate per 1,000 views. At ₹20 per 1,000, a clip with 50,000 views earns ₹1,000. Some campaigns have a minimum view count and a most-per-clip limit, both shown on the campaign."],
  ["When do I get paid?", "Views are counted a few days after you post (usually 7, each campaign shows its number). Once your clip is approved, the amount shows as owed in your dashboard, and payouts go to your UPI ID. You get a notification when the money is sent."],
  ["How are Instagram and X views counted?", "YouTube views are read automatically. For Instagram and X, wait the campaign's days (usually 7), open your clip's view stats (Insights), take a screenshot that shows the views, and add it to the clip under My clips."],
  ["Why was my clip refused?", "The most common reasons: the clip is on a different account from the one in your profile, it was posted before the campaign started, it was already sent in, or it breaks a campaign rule (no credit, copyrighted music, a plain reupload). The reason is always shown on the clip."],
  ["Can I use more than one account?", "One account per platform per profile. Add your YouTube, Instagram, X and TikTok handles, and you can post on all four."],
  ["What happens when the budget runs out?", "The campaign closes on its own and stops taking new clips. Clips that were already approved are still paid."],
  ["Do I have to use the ClipCrest clip maker?", "No. Any clip that follows the campaign's rules counts, however you made it. The clip maker is free and just makes it faster: it finds the best moments and adds captions for you."],
]

function Faq({ contact }: { contact: string }) {
  return (
    <section id="faq" className="scroll-mt-20 py-20 max-[560px]:py-14">
      <div className={cn(wrap, "grid grid-cols-[.75fr_1.25fr] items-start gap-14 max-[980px]:grid-cols-1 max-[980px]:gap-5")}>
        <div className="sticky top-22.5 max-[980px]:static">
          <Kicker>FAQ</Kicker>
          <h2 className={h2}>Questions clippers ask.</h2>
          {contact && (
            <div className="mt-6.5 flex flex-col gap-1 rounded-xl border border-brand-line bg-brand-soft p-5">
              <b className="text-base font-semibold">Still stuck?</b>
              <span className="text-sm text-dim">Email us and a real person will help.</span>
              <a href={"mailto:" + contact} className="mt-1.5 w-fit rounded-sm font-semibold text-brand-deep underline underline-offset-3">{contact}</a>
            </div>
          )}
        </div>
        <div>
          {FAQ.map(([q, a], i) => (
            <details key={q} open={i === 0} className="group border-b border-line py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <PlusIcon aria-hidden className="size-5.5 shrink-0 text-brand-deep transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="mt-2.5 max-w-[720px] text-dim">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- footer (EARN-INFO-05, -06)

function Footer({ contact, myEarnings }: { contact: string; myEarnings: string }) {
  const cols: [string, [string, string][]][] = [
    ["Earn", [["Live campaigns", "#campaigns"], ["How we verify", "#checks"], ["Leaderboard", "#leaderboard"], ["My earnings", myEarnings]]],
    ["Clip maker", [["What it does", "/clip-maker"], ["Download free", "#download"], ["Create an account", "/signup"]]],
    ["Legal", [["Terms of Service", "/terms"], ["Privacy Policy", "/privacy"], ["Acceptable Use", "/acceptable-use"]]],
  ]
  return (
    <footer className="surface-frame bg-frame pt-14 pb-7 text-sm text-frame-dim max-[560px]:pb-24">
      <div className={wrap}>
        <div className="grid grid-cols-[1.4fr_repeat(3,1fr)] gap-8 max-[980px]:grid-cols-2">
          <div>
            <a href="/" aria-label="ClipCrest home" className="mb-3.5 inline-block rounded-md"><Logo on="dark" className="h-7.5" /></a>
            <p className="max-w-[300px] leading-relaxed">The AI clip maker for streams, and paid clipping campaigns for the people who post them.</p>
          </div>
          {cols.map(([title, links]) => (
            <div key={title}>
              <h2 className="mt-1 mb-3.5 text-[13px] font-semibold text-white">{title}</h2>
              <ul className="flex flex-col gap-2.5">
                {links.map(([label, href]) => (
                  <li key={label}><a href={href} className="rounded-sm transition-colors hover:text-brand">{label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-11 flex flex-wrap justify-between gap-3 border-t border-frame-line pt-5 text-[13px]">
          <span>© {year} ClipCrest</span>
          {contact && <span>Want clippers for your channel? <a href={"mailto:" + contact} className="rounded-sm underline underline-offset-3 transition-colors hover:text-brand">{contact}</a></span>}
        </div>
        <p className="mt-3.5 max-w-[720px] text-xs text-frame-dim/80">Example clips on this site come from public streams and are credited to their creators. ClipCrest isn't affiliated with or endorsed by them.</p>
      </div>
    </footer>
  )
}
