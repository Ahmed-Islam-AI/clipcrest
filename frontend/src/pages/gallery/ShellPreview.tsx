import { useState } from "react"
import { cn } from "cn"
import {
  BellIcon, FilmIcon, HomeIcon, IndianRupeeIcon, Link2Icon, MenuIcon, MoreHorizontalIcon, PanelLeftCloseIcon,
  PanelLeftOpenIcon, PlayIcon, PlusIcon, ScissorsIcon, SettingsIcon, ClockIcon, SparklesIcon, UploadIcon, ZapIcon,
  LogOutIcon, ChartColumnIcon,
} from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { StatusBadge } from "@/components/brand/StatusBadge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

// A non-working preview of the refreshed app shell, with made-up creators and clips. Nothing here talks to the server.

type Clip = { hook: string; title: string; caption: [string, string]; font: string; score: number; length: string; state: string }

const CLIPS: Clip[] = [
  { hook: "The 1v4 clutch", title: "Mira holds B site alone with 3 HP and chat loses it", caption: ["NO WAY SHE", "HELD THAT"], font: "font-anton", score: 96, length: "0:41", state: "done" },
  { hook: "Chat called it first", title: "A viewer predicts the exact round the enemy team throws", caption: ["CHAT KNEW", "ALL ALONG"], font: "font-archivo", score: 91, length: "0:33", state: "done" },
  { hook: "Coffee spill mid-round", title: "Keeps aiming while her desk floods, still gets the kill", caption: ["THE DESK IS", "FLOODING"], font: "font-poppins font-extrabold", score: 88, length: "0:27", state: "rendering" },
  { hook: "Rank-up moment", title: "The final game to Immortal, from the last round to the scream", caption: ["IMMORTAL", "AT LAST"], font: "font-anton", score: 84, length: "0:58", state: "queued" },
  { hook: "Raid from Dev Arcade", title: "Two hundred people arrive mid-sentence and she pretends nothing happened", caption: ["WE HAVE", "VISITORS"], font: "font-archivo", score: 79, length: "0:36", state: "error" },
]

const NAV_ICON = "size-[17px] shrink-0"

function NavItem({ icon, label, on, mini, extra, onClick }: {
  icon: React.ReactNode; label: string; on?: boolean; mini?: boolean; extra?: React.ReactNode; onClick?: () => void
}) {
  const item = (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? "page" : undefined}
      className={cn(
        "relative flex h-[34px] w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring",
        on ? "bg-brand font-semibold text-brand-ink hover:bg-brand-hi" : "text-frame-text hover:bg-frame-2 [&>svg]:text-frame-dim",
        mini && "justify-center px-0",
      )}
    >
      {icon}
      {!mini && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!mini && extra}
    </button>
  )
  if (!mini) return item
  return (
    <Tooltip>
      <TooltipTrigger asChild>{item}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

function TabCount({ children }: { children: React.ReactNode }) {
  return (
    <span className="min-w-5 rounded-full bg-background px-1.5 text-center text-[11px] font-semibold text-dim in-data-[state=active]:bg-brand-ink/15 in-data-[state=active]:text-brand-ink">
      {children}
    </span>
  )
}

function CreatorAvatar({ initials, on }: { initials: string; on?: boolean }) {
  return (
    <Avatar className="size-[22px] after:hidden">
      <AvatarFallback className={cn("text-[10px] font-bold", on ? "bg-brand-ink text-brand" : "bg-brand/20 text-brand-hi")}>{initials}</AvatarFallback>
    </Avatar>
  )
}

function Sidebar({ mini, onToggle, onPick }: { mini: boolean; onToggle?: () => void; onPick?: () => void }) {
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
            className="text-frame-dim hover:bg-frame-2 hover:text-frame-text"
          >
            {mini ? <PanelLeftOpenIcon /> : <PanelLeftCloseIcon />}
          </Button>
        )}
      </div>

      <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none]">
        <NavItem mini={mini} onClick={onPick} icon={<HomeIcon className={NAV_ICON} />} label="Home" />
        <NavItem
          mini={mini}
          onClick={onPick}
          icon={<FilmIcon className={NAV_ICON} />}
          label="All videos"
          extra={<span className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-2 py-px text-[11px] font-semibold text-brand-hi"><span className="size-2 animate-spin rounded-full border-2 border-current border-r-transparent" />1 working</span>}
        />
        <NavItem mini={mini} onClick={onPick} icon={<IndianRupeeIcon className={NAV_ICON} />} label="Earn" extra={<span className="rounded-full bg-brand px-2 py-px text-[11px] font-semibold text-brand-ink">New</span>} />

        {!mini && <h4 className="px-2.5 pt-3.5 pb-1 text-xs font-medium text-frame-dim">Creators</h4>}
        {mini && <div className="mx-3 my-2.5 h-px bg-frame-line" />}
        <NavItem
          mini={mini}
          on
          onClick={onPick}
          icon={<CreatorAvatar initials="MP" on />}
          label="Mira Plays"
          extra={<span className="inline-flex items-center gap-1 rounded-[5px] bg-live px-1.5 py-px text-[11px] font-semibold text-white"><span className="size-1.5 animate-live rounded-full bg-current" />Live</span>}
        />
        <NavItem mini={mini} onClick={onPick} icon={<CreatorAvatar initials="DA" />} label="Dev Arcade" />
        <NavItem mini={mini} onClick={onPick} icon={<CreatorAvatar initials="KC" />} label="Kira Chats" />
        <NavItem mini={mini} onClick={onPick} icon={<PlusIcon className={NAV_ICON} />} label="New creator" />
      </nav>

      <div className="flex flex-col gap-2 border-t border-frame-line pt-3">
        <button
          type="button"
          className={cn(
            "flex cursor-pointer items-center gap-2.5 rounded-md bg-frame-2 p-2 text-left transition-colors outline-none hover:bg-frame-3 focus-visible:outline-2 focus-visible:outline-ring",
            mini && "justify-center bg-transparent px-0 hover:bg-frame-2",
          )}
        >
          <span className="grid size-[30px] shrink-0 place-items-center rounded-md bg-brand/15 text-brand"><ZapIcon className="size-4" /></span>
          {!mini && (
            <>
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <small className="text-xs font-medium text-frame-dim">AI</small>
                <b className="truncate text-sm font-semibold text-frame-text">Gemini</b>
              </span>
              <span className="text-xs whitespace-nowrap text-frame-dim tabular-nums">142 today</span>
            </>
          )}
        </button>

        <div className={cn("flex items-center gap-1", mini && "flex-col")}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md p-1 text-left transition-colors outline-none hover:bg-frame-2 focus-visible:outline-2 focus-visible:outline-ring aria-expanded:bg-frame-2",
                  mini && "flex-none",
                )}
              >
                <Avatar className="size-[30px] after:hidden">
                  <AvatarFallback className="bg-brand text-xs font-bold text-brand-ink">AM</AvatarFallback>
                </Avatar>
                {!mini && (
                  <span className="flex min-w-0 flex-col leading-tight">
                    <b className="truncate text-[13px] font-semibold text-frame-text">Asha Mehta</b>
                    <span className="truncate text-xs text-frame-dim">asha@example.com</span>
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuLabel>Signed in as asha@example.com</DropdownMenuLabel>
              <DropdownMenuItem><SettingsIcon />Settings</DropdownMenuItem>
              <DropdownMenuItem><ChartColumnIcon />AI usage</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive"><LogOutIcon />Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon-sm" aria-label="Notifications, 3 new" className="relative text-frame-dim hover:bg-frame-2 hover:text-frame-text">
            <BellIcon />
            <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full border-2 border-frame bg-live px-1 text-[10px] leading-none font-bold text-white">3</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

function ClipCard({ clip }: { clip: Clip }) {
  const ready = clip.state === "done"
  return (
    <article className="group/clip flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-card transition-colors hover:border-line-2">
      <div className="@container relative aspect-[9/16] overflow-hidden bg-[linear-gradient(165deg,var(--frame-3),var(--frame)_70%)]">
        {clip.state === "rendering" || clip.state === "queued" ? (
          <div className="absolute inset-0 grid place-items-center p-4 text-center text-[13px] font-medium text-frame-dim">
            {clip.state === "rendering" ? "Rendering the clip…" : "Waiting for its turn"}
          </div>
        ) : clip.state === "error" ? (
          <div className="absolute inset-0 grid place-items-center p-4 text-center text-[13px] font-medium text-frame-dim">
            This part of the video could not be fetched.
          </div>
        ) : (
          <p className={cn("absolute inset-x-2 top-[56%] text-center text-[12cqw] leading-[1.05] text-white uppercase [-webkit-text-stroke:5px_black] [paint-order:stroke_fill]", clip.font)}>
            {clip.caption[0]}
            <br />
            <span className="text-brand">{clip.caption[1]}</span>
          </p>
        )}
        <span className="absolute top-2.5 left-2.5 rounded-md bg-brand px-2 py-0.5 text-xs font-semibold text-brand-ink tabular-nums" title="How good the AI thinks this moment is">
          {clip.score}
        </span>
        <span className="absolute top-2.5 right-2.5 rounded-md bg-frame/80 px-1.5 py-0.5 text-[11px] font-semibold text-frame-text tabular-nums">{clip.length}</span>
        {ready && (
          <span className="absolute bottom-2.5 left-2.5 grid size-[34px] place-items-center rounded-full bg-brand text-brand-ink transition-colors group-hover/clip:bg-brand-hi">
            <PlayIcon className="ml-0.5 size-4 fill-current" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[13px] font-semibold text-foreground">{clip.hook}</p>
        <p className="line-clamp-2 text-[13px] text-dim">{clip.title}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <StatusBadge state={clip.state} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`More for ${clip.hook}`}><MoreHorizontalIcon /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem>Edit captions</DropdownMenuItem>
              <DropdownMenuItem>Schedule a post</DropdownMenuItem>
              <DropdownMenuItem>Download</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Delete clip</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </article>
  )
}

export function ShellPreview() {
  const [mini, setMini] = useState(false)
  const [drawer, setDrawer] = useState(false)

  return (
    <div className="flex h-[780px] overflow-hidden rounded-xl bg-background min-[900px]:bg-frame">
      <aside
        aria-label="Sidebar"
        className={cn("surface-frame hidden shrink-0 bg-frame text-frame-text transition-[width] duration-200 min-[900px]:block", mini ? "w-[76px]" : "w-60")}
      >
        <Sidebar mini={mini} onToggle={() => setMini(!mini)} />
      </aside>

      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" showCloseButton={false} className="surface-frame border-frame-line bg-frame p-0 text-frame-text data-[side=left]:w-[280px]">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">ClipCrest sections and your creators</SheetDescription>
          <Sidebar mini={false} onPick={() => setDrawer(false)} />
        </SheetContent>
      </Sheet>

      <main className="@container/main min-w-0 flex-1 overflow-y-auto bg-background min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:rounded-xl">
        <header className="sticky top-0 z-10 flex min-h-[54px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-background px-4 py-2.5 @min-[640px]/main:px-7">
          <Button variant="ghost" size="icon-sm" className="min-[900px]:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <MenuIcon />
          </Button>
          <Avatar className="size-[42px] border-2 border-live p-0.5 after:hidden max-[560px]:size-9">
            <AvatarFallback className="bg-brand-soft text-[15px] font-bold text-brand-deep">MP</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 @min-[640px]/main:flex-none @min-[1000px]/main:max-w-[calc(50%-260px)]">
            <h1 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">Mira Plays</h1>
            <Badge variant="live" className="mt-0.5">Live on Twitch</Badge>
          </div>
          <Tabs defaultValue="clips" className="order-last basis-full @min-[640px]/main:order-none @min-[640px]/main:basis-auto @min-[1000px]/main:absolute @min-[1000px]/main:top-1/2 @min-[1000px]/main:left-1/2 @min-[1000px]/main:-translate-1/2">
            <TabsList variant="pill" aria-label="Creator sections" className="w-full @min-[640px]/main:w-fit @max-[639px]/main:*:data-[slot=tabs-trigger]:flex-1!">
              <TabsTrigger value="clips"><ScissorsIcon />Clips<TabCount>24</TabCount></TabsTrigger>
              <TabsTrigger value="setup"><SettingsIcon />Setup</TabsTrigger>
              <TabsTrigger value="activity"><ClockIcon />Activity<TabCount>6</TabCount></TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="danger" className="max-[560px]:hidden">Stop recording</Button>
            <Button variant="primary">
              <ScissorsIcon />
              Clip now
            </Button>
          </div>
        </header>

        <div className="mx-auto flex max-w-[1280px] flex-col gap-7 px-4 pt-5 pb-16 @min-[640px]/main:px-8 @min-[640px]/main:pt-7">
          <form className="rounded-xl border border-line-2 bg-muted transition-colors focus-within:border-brand-deep" onSubmit={(e) => e.preventDefault()}>
            <div className="relative flex items-center">
              <Link2Icon className="pointer-events-none absolute left-4 size-5 text-faint" />
              <Input
                aria-label="Video link"
                placeholder="Paste a YouTube, Twitch or Kick link"
                className="h-14 rounded-xl border-0 bg-transparent pl-12 text-base focus-visible:ring-0"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3">
              <Button type="button" variant="secondary" size="sm" className="rounded-full border-0"><UploadIcon />Upload a file</Button>
              <Button type="button" variant="secondary" size="sm" className="rounded-full border-0"><SparklesIcon />8 clips, 30 to 60 s</Button>
              <span className="ml-auto hidden text-xs text-faint @min-[700px]/main:inline">Captions: Bold yellow · Layout: Split screen</span>
              <Button type="submit" variant="primary" className="max-[560px]:w-full">Make clips</Button>
            </div>
          </form>

          <section aria-labelledby="job-1" className="flex flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-[linear-gradient(135deg,var(--frame-3),var(--frame))] max-[560px]:w-24">
                <span className="absolute right-1.5 bottom-1.5 rounded-md bg-frame/80 px-1.5 text-[11px] font-semibold text-frame-text">3:12:40</span>
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="job-1" className="line-clamp-2 text-[15px] font-semibold text-foreground">Late-night ranked grind with chat: road to Immortal</h3>
                <p className="mt-0.5 text-[13px] text-dim">Twitch recording · started 2 hours ago · 5 of 8 clips made</p>
                <div className="mt-2 flex max-w-md items-center gap-2.5">
                  <Progress value={64} aria-label="Making clips" className="flex-1" />
                  <span className="text-xs font-semibold text-dim tabular-nums">64%</span>
                </div>
              </div>
              <StatusBadge state="running" label="Writing captions" className="max-[640px]:hidden" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 @min-[640px]/main:grid-cols-[repeat(auto-fill,minmax(168px,1fr))] @min-[640px]/main:gap-4">
              {CLIPS.map((c) => <ClipCard key={c.hook} clip={c} />)}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
