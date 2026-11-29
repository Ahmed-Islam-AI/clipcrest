import { useLocation, useNavigate } from "react-router"
import { cn } from "cn"
import { ClockIcon, MenuIcon, ScissorsIcon, SettingsIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { drawer } from "../flags"
import { usePageHeader, type PageHeader, type TopTab } from "../page"
import { CREATOR_TABS, paths, viewOf } from "../paths"
import { useStatus, useSyncData } from "../sync"
import type { Status } from "../types"
import { CreatorAvatar, CreatorStatus } from "./bits"
import { followSite, GitHubIcon } from "./brand-icons"

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

/** "Star on GitHub" (or "₹ Earn money") and "Follow me", on Home and All videos (APP-TOP-06). */
function LinkActions({ status }: { status: Status | undefined }) {
  const L = status?.links
  if (!L) return null
  const f = L.follow ? followSite(L.follow) : null
  return (
    <>
      {L.repo ? (
        <Button asChild className="max-[560px]:h-[34px] max-[560px]:px-2.5 max-[560px]:text-[13px]">
          <a href={L.repo} target="_blank" rel="noopener" title="Star ClipCrest on GitHub">
            <GitHubIcon />
            <span>Star<span className="max-[560px]:hidden"> on GitHub</span></span>
          </a>
        </Button>
      ) : L.earn ? (
        <Button asChild className="max-[560px]:h-[34px] max-[560px]:px-2.5 max-[560px]:text-[13px]">
          <a href={L.earn} target="_blank" rel="noopener" title="Get paid for the clips you post">
            ₹<span>Earn<span className="max-[560px]:hidden"> money</span></span>
          </a>
        </Button>
      ) : null}
      {f && (
        <Button asChild variant="primary" className="max-[560px]:h-[34px] max-[560px]:px-2.5 max-[560px]:text-[13px]">
          <a href={L.follow} target="_blank" rel="noopener" title={`Follow the maker of ClipCrest${f.name ? " on " + f.name : ""}`}>
            <f.Icon />
            Follow me
          </a>
        </Button>
      )}
    </>
  )
}

/** What the shell itself puts in the top bar for the open address (APP-TOP-01..04). Views add to it with usePage(). */
function useDefaults(): PageHeader & { creator: boolean } {
  const status = useStatus()
  const { jobs, creators } = useSyncData()
  const { pathname } = useLocation()
  const view = viewOf(pathname)
  if (view.startsWith("c:")) {
    const c = creators.find((x) => "c:" + x.id === view)
    if (!c) return { creator: true }
    const nJobs = jobs.filter((j) => j.creator === c.id).length, nLog = c.log?.length ?? 0
    const tabs: TopTab[] = [
      { value: "clips", label: "Clips", icon: ScissorsIcon, count: nJobs, to: paths.creator(c.id), replace: true },
      { value: "setup", label: "Setup", icon: SettingsIcon, to: paths.creator(c.id, "setup"), replace: true },
      { value: "activity", label: "Activity", icon: ClockIcon, count: nLog, to: paths.creator(c.id, "activity"), replace: true },
    ]
    const t = pathname.split("/")[3]
    return {
      creator: true,
      title: c.name,
      subtitle: <CreatorStatus c={c} className="mt-0.5" />,
      icon: <CreatorAvatar c={c} big />,
      tabs,
      tab: (CREATOR_TABS as readonly string[]).includes(t) ? t : "clips",
    }
  }
  const recording = creators.filter((x) => x.live_job).length
  const n = creators.length
  return {
    creator: false,
    title: { overview: "Home", library: "All videos", settings: "Settings", usage: "AI usage" }[view],
    subtitle: {
      overview: `${greeting()}. ${n} creator${n === 1 ? "" : "s"}${recording ? `, ${recording} recording now` : ""}.`,
      library: "Every video and recording, across all creators.",
      settings: status?.accounts === false ? "Your AI key and connected apps." : "Your profile, security and connected apps.",
      usage: "What the AI has been used for.",
    }[view],
  }
}

/** The bar at the top of the main panel: menu button on phones, picture, title, subtitle, tabs and buttons. */
export function Topbar({ stuck, ready }: { stuck: boolean; ready: boolean }) {
  const status = useStatus()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const view = viewOf(pathname)
  const own = usePageHeader()
  const base = useDefaults()
  const h: PageHeader = ready ? { ...base, ...own } : {}
  const tabs = h.tabs ?? []

  return (
    <header
      className={cn(
        "sticky top-0 z-10 flex min-h-[54px] flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background px-4 py-2.5 transition-colors @min-[640px]/main:px-7",
        stuck || tabs.length ? "border-line" : "border-transparent",
      )}
    >
      <Button variant="ghost" size="icon-sm" className="min-[900px]:hidden" aria-label="Open menu" onClick={drawer.open}>
        <MenuIcon />
      </Button>
      {h.icon}
      <div className={cn("min-w-0 flex-1", tabs.length > 0 && "@min-[760px]/main:flex-none @min-[1000px]/main:max-w-[calc(50%-260px)]")}>
        <h1 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground max-[560px]:text-[17px]">{h.title}</h1>
        {typeof h.subtitle === "string" ? <p className="text-xs break-words text-dim">{h.subtitle}</p> : h.subtitle}
      </div>
      {tabs.length > 0 && (
        <Tabs
          value={h.tab ?? tabs.find((t) => t.to === pathname)?.value ?? ""}
          onValueChange={(v) => {
            const t = tabs.find((x) => x.value === v)
            if (t) navigate(t.to, { replace: t.replace })
          }}
          className="order-last basis-full @min-[760px]/main:order-none @min-[760px]/main:basis-auto @min-[1000px]/main:absolute @min-[1000px]/main:top-1/2 @min-[1000px]/main:left-1/2 @min-[1000px]/main:-translate-1/2"
        >
          <TabsList variant="pill" aria-label={base.creator ? "Creator sections" : "Sections"} className="w-full @min-[760px]/main:w-fit @max-[759px]/main:*:data-[slot=tabs-trigger]:flex-1!">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.icon && <t.icon />}
                {t.label}
                {t.count ? (
                  <span className="min-w-5 rounded-full bg-background px-1.5 text-center text-[11px] font-semibold text-dim in-data-[state=active]:bg-brand-ink/15 in-data-[state=active]:text-brand-ink">
                    {t.count > 99 ? "99+" : t.count}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {h.actions}
        {ready && (view === "overview" || view === "library") && <LinkActions status={status} />}
      </div>
    </header>
  )
}
