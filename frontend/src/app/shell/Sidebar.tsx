import type { ReactNode } from "react"
import { useLocation, useNavigate } from "react-router"
import { cn } from "cn"
import { FilmIcon, HouseIcon, IndianRupeeIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, PlusIcon, ShieldCheckIcon, ZapIcon } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { liveOn, PLATFORM_NAMES } from "../creator"
import { newCreator } from "../flags"
import { paths, viewOf } from "../paths"
import { useStatus, useSyncData } from "../sync"
import { AccountMenu } from "./AccountMenu"
import { Bell } from "./Bell"
import { CreatorAvatar } from "./bits"

const NAV_ICON = "size-[17px] shrink-0"

/** One sidebar row: a button for views inside the app, a link (`href`) for other pages. */
function NavItem({ icon, label, on, mini, extra, onClick, href, newTab, title, tour }: {
  icon: ReactNode; label: string; on?: boolean; mini?: boolean; extra?: ReactNode
  onClick?: () => void; href?: string; newTab?: boolean; title?: string; tour?: string
}) {
  const cls = cn(
    "relative flex h-[34px] w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium no-underline transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring",
    on ? "bg-brand font-semibold text-brand-ink hover:bg-brand-hi" : "text-frame-text hover:bg-frame-2 [&>svg]:text-frame-dim",
    mini && "justify-center px-0",
  )
  const body = (
    <>
      {icon}
      <span className={mini ? "sr-only" : "min-w-0 flex-1 truncate"}>{label}</span>
      {!mini && extra}
    </>
  )
  const item = href ? (
    <a href={href} className={cls} title={mini ? undefined : title ?? label} {...(newTab ? { target: "_blank", rel: "noopener" } : {})}>{body}</a>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-current={on ? "page" : undefined} title={mini ? undefined : title ?? label} data-tour={tour}>{body}</button>
  )
  if (!mini) return item
  return (
    <Tooltip>
      <TooltipTrigger asChild>{item}</TooltipTrigger>
      <TooltipContent side="right">{title ?? label}</TooltipContent>
    </Tooltip>
  )
}

function Heading({ mini, children }: { mini: boolean; children: ReactNode }) {
  return mini ? <div className="mx-3 my-2.5 h-px shrink-0 bg-frame-line" /> : <h4 className="px-2.5 pt-3.5 pb-1 text-xs font-medium text-frame-dim">{children}</h4>
}

/** The sidebar's content: in the left column on wide screens, in the drawer on phones. */
export function Sidebar({ mini, onToggle }: { mini: boolean; onToggle?: () => void }) {
  const status = useStatus()
  const { jobs, creators } = useSyncData()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const view = viewOf(pathname)
  const signIn = status?.accounts !== false
  const working = jobs.filter((j) => j.status === "queued" || j.status === "running").length
  const ai = status?.ai
  // Switching from one creator to another keeps the tab that was open, as before.
  const creatorTab = view.startsWith("c:") ? pathname.split("/")[3] : undefined

  return (
    <div className="flex h-full min-h-0 flex-col px-2.5 pt-3.5 pb-3">
      <div className={cn("flex items-center justify-between gap-2 pb-5", mini ? "flex-col px-0" : "pr-1 pl-1.5")}>
        {mini ? <Logo mark className="size-8" /> : <Logo on="dark" className="h-8" />}
        {onToggle && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggle}
            aria-label={mini ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!mini}
            className="text-frame-dim hover:bg-frame-2 hover:text-frame-text aria-expanded:bg-transparent aria-expanded:text-frame-dim aria-expanded:hover:bg-frame-2 aria-expanded:hover:text-frame-text"
          >
            {mini ? <PanelLeftOpenIcon /> : <PanelLeftCloseIcon />}
          </Button>
        )}
      </div>

      <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none]">
        <NavItem mini={mini} on={view === "overview"} onClick={() => navigate(paths.home)} icon={<HouseIcon className={NAV_ICON} />} label="Home" />
        <NavItem
          mini={mini}
          on={view === "library"}
          onClick={() => navigate(paths.videos)}
          icon={<FilmIcon className={NAV_ICON} />}
          label="All videos"
          tour="videos"
          extra={
            working ? (
              <span title={`${working} working now`} className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-px text-[11px] font-semibold whitespace-nowrap", view === "library" ? "bg-brand-ink/15 text-brand-ink" : "bg-brand/15 text-brand-hi")}>
                <span aria-hidden className="size-2 animate-spin rounded-full border-2 border-current border-r-transparent" />
                {working} working
              </span>
            ) : jobs.length ? (
              <span className={cn("rounded-full px-2 py-px text-[11px] font-semibold tabular-nums", view === "library" ? "bg-brand-ink/15 text-brand-ink" : "bg-frame-text/10 text-frame-text")}>{jobs.length}</span>
            ) : null
          }
        />
        {status?.earn_url && (
          <NavItem
            mini={mini}
            href={status.earn_url}
            newTab={!signIn}
            title="Earn: paid clipping campaigns"
            icon={<IndianRupeeIcon className={NAV_ICON} />}
            label="Earn"
            extra={<span className="rounded-full bg-brand px-2 py-px text-[11px] font-semibold text-brand-ink">New</span>}
          />
        )}

        <Heading mini={mini}>Creators</Heading>
        {creators.map((c) => {
          const on = view === "c:" + c.id
          const live = liveOn(c)
          return (
            <NavItem
              key={c.id}
              mini={mini}
              on={on}
              onClick={() => navigate(paths.creator(c.id, creatorTab))}
              icon={<CreatorAvatar c={c} on={on} />}
              label={c.name}
              extra={
                c.live_job ? (
                  <span title="Recording now" className="inline-flex items-center gap-1 rounded-[5px] bg-live px-1.5 py-px text-[11px] font-semibold text-white">
                    <span aria-hidden className="size-1.5 animate-live rounded-full bg-current" />Rec
                  </span>
                ) : live.length ? (
                  <span
                    title={`Live on ${live.map(([k]) => PLATFORM_NAMES[k] ?? k).join(" and ")}`}
                    className={cn("inline-flex items-center gap-1 rounded-[5px] px-1.5 py-px text-[11px] font-semibold", on ? "bg-live text-white" : "bg-live/25 text-frame-text")}
                  >
                    <span aria-hidden className="size-1.5 animate-live rounded-full bg-current" />Live
                  </span>
                ) : null
              }
            />
          )
        })}
        <NavItem mini={mini} onClick={newCreator.open} icon={<PlusIcon className={NAV_ICON} />} label="New creator" tour="new-creator" />

        {status?.user?.is_admin && signIn && (
          <>
            <Heading mini={mini}>Owner</Heading>
            <NavItem mini={mini} href="/admin" icon={<ShieldCheckIcon className={NAV_ICON} />} label="Admin dashboard" />
            {status.earn_url && <NavItem mini={mini} href="/admin/earn" icon={<IndianRupeeIcon className={NAV_ICON} />} label="Earn campaigns" />}
          </>
        )}
      </nav>

      <div className="flex flex-col gap-2 border-t border-frame-line pt-3">
        {ai && (
          <AiCard
            mini={mini}
            on={view === "usage"}
            onClick={() => navigate(paths.usage)}
            title={ai.ready ? `AI: ${ai.provider || "ready"}, ${ai.today_calls || 0} calls today` : "The AI is not set up"}
            name={ai.ready ? ai.provider || "Ready" : "Not set up"}
            today={ai.ready ? `${(ai.today_calls || 0).toLocaleString()} today` : ""}
          />
        )}
        {status?.user && (
          <div data-tour="me" className={cn("flex items-center gap-1", mini && "flex-col")}>
            <AccountMenu mini={mini} />
            <Bell />
          </div>
        )}
      </div>
    </div>
  )
}

/** "AI", the service and today's calls. Opens AI usage (APP-NAV-10). */
function AiCard({ mini, on, onClick, title, name, today }: { mini: boolean; on: boolean; onClick: () => void; title: string; name: string; today: string }) {
  const card = (
    <button
      type="button"
      onClick={onClick}
      title={mini ? undefined : title}
      data-tour="ai"
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-md border bg-frame-2 p-2 text-left transition-colors outline-none hover:bg-frame-3 focus-visible:outline-2 focus-visible:outline-ring",
        on ? "border-brand/50" : "border-transparent",
        mini && "justify-center bg-transparent px-0 hover:bg-frame-2",
      )}
    >
      <span className="grid size-[30px] shrink-0 place-items-center rounded-md bg-brand/15 text-brand"><ZapIcon className="size-4" /></span>
      {mini && <span className="sr-only">AI {name}</span>}
      {!mini && (
        <>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <small className="text-xs font-medium text-frame-dim">AI</small>
            <b className="truncate text-sm font-semibold text-frame-text">{name}</b>
          </span>
          {today && <span className="text-xs whitespace-nowrap text-frame-dim tabular-nums">{today}</span>}
        </>
      )}
    </button>
  )
  if (!mini) return card
  return (
    <Tooltip>
      <TooltipTrigger asChild>{card}</TooltipTrigger>
      <TooltipContent side="right">{title}</TooltipContent>
    </Tooltip>
  )
}
