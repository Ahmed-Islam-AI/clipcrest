import { useState } from "react"
import { toast } from "sonner"
import {
  AlertTriangleIcon, CalendarClockIcon, CheckIcon, DownloadIcon, InfoIcon, Link2Icon, MoreHorizontalIcon,
  PlusIcon, ScissorsIcon, SettingsIcon, Trash2Icon, UploadIcon, ClockIcon,
} from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { StatusBadge } from "@/components/brand/StatusBadge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ShellPreview } from "./ShellPreview"

const TOKENS: [group: string, names: string[]][] = [
  ["Brand", ["--brand", "--brand-hi", "--brand-press", "--brand-ink", "--brand-soft", "--brand-line", "--brand-deep"]],
  ["Frame (sidebar)", ["--frame", "--frame-2", "--frame-3", "--frame-line", "--frame-text", "--frame-dim"]],
  ["Surface and text", ["--bg", "--muted", "--line", "--line-2", "--text", "--dim", "--faint"]],
  ["Status", ["--good", "--good-soft", "--bad", "--bad-soft", "--warn", "--warn-soft", "--live"]],
]

const TYPE: [name: string, spec: string, className: string, sample: string][] = [
  ["Hero", "28 / 700", "text-[28px] leading-tight font-bold tracking-[-0.03em]", "Clip your stream while it's still live"],
  ["Dialog title", "18 / 600", "text-lg font-semibold", "Delete 3 clips?"],
  ["Card title", "15 / 600", "text-[15px] font-semibold", "Late-night ranked grind with chat"],
  ["Body", "14 / 400", "text-sm", "ClipCrest listens to the stream and picks the moments chat reacts to."],
  ["Small", "13 / 400", "text-[13px] text-dim", "Twitch recording · started 2 hours ago · 5 of 8 clips made"],
  ["Label", "12 / 600", "text-xs font-semibold text-dim", "CAPTION STYLE"],
  ["Number", "26 / 600, tabular", "text-[26px] font-semibold tracking-[-0.03em] tabular-nums", "1,284 clips"],
]

const CAPTION_FONTS: [name: string, className: string][] = [
  ["Anton", "font-anton"],
  ["Archivo Black", "font-archivo"],
  ["Poppins 800", "font-poppins font-extrabold"],
]

const POSTS = [
  { clip: "The 1v4 clutch", where: "YouTube Shorts", when: "Today, 6:30 pm", state: "posted" },
  { clip: "Chat called it first", where: "Instagram Reels", when: "Today, 9:00 pm", state: "posting" },
  { clip: "Coffee spill mid-round", where: "X", when: "Tomorrow, 1:15 pm", state: "queued", label: "Tomorrow, 1:15 pm" },
  { clip: "Raid from Dev Arcade", where: "YouTube Shorts", when: "Yesterday, 8:00 pm", state: "failed" },
]

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${id}-h`} className="text-lg font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {note && <p className="text-[13px] text-dim">{note}</p>}
      </div>
      {children}
    </section>
  )
}

function Panel({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 rounded-lg border border-line bg-background p-5 ${className ?? ""}`}>
      {title && <h3 className="mb-3.5 text-xs font-semibold text-dim">{title}</h3>}
      {children}
    </div>
  )
}

function Swatch({ name }: { name: string }) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="size-10 shrink-0 rounded-md border border-line" style={{ background: `var(${name})` }} />
      <span className="min-w-0 leading-tight">
        <code className="block truncate text-[13px] font-semibold text-foreground">{name}</code>
        <span className="text-xs text-dim uppercase tabular-nums">{value}</span>
      </span>
    </div>
  )
}

function TabCount({ children }: { children: React.ReactNode }) {
  return (
    <span className="min-w-5 rounded-full bg-background px-1.5 text-center text-[11px] font-semibold text-dim in-data-[state=active]:bg-brand-ink/15 in-data-[state=active]:text-brand-ink">
      {children}
    </span>
  )
}

export function Gallery() {
  const [captions, setCaptions] = useState(true)
  const [showFailed, setShowFailed] = useState(true)

  return (
    <div className="min-h-svh bg-muted">
      <header className="border-b border-line bg-background">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-6">
          <Logo className="h-8" />
          <Separator orientation="vertical" className="h-6! max-sm:hidden" />
          <div className="order-last min-w-0 basis-full sm:order-none sm:basis-0 sm:flex-1">
            <h1 className="text-[15px] font-semibold text-foreground">Design system</h1>
            <p className="text-[13px] text-dim">Palette: Riptide. Every colour on this page comes from src/styles/theme.css.</p>
          </div>
          <Badge variant="outline" className="ml-auto">Dev only, not built</Badge>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1280px] flex-col gap-12 px-4 py-8 sm:px-6">
        <Section id="shell" title="App shell" note="Sidebar collapses to 76 px; under 900 px wide it becomes a drawer (the menu button).">
          <ShellPreview />
        </Section>

        <Section id="tokens" title="Colour tokens" note="Change the palette by editing these values in theme.css, and nothing else.">
          <div className="grid gap-4 md:grid-cols-2">
            {TOKENS.map(([group, names]) => (
              <Panel key={group} title={group}>
                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  {names.map((n) => <Swatch key={n} name={n} />)}
                </div>
              </Panel>
            ))}
          </div>
          <Panel title="Radii" className="mt-4">
            <div className="flex flex-wrap gap-6">
              {[["--r-sm", "rounded-md", "8 px: inputs, menu items"], ["--r", "rounded-lg", "12 px: buttons, cards"], ["--r-lg", "rounded-xl", "16 px: dialogs, the content card"]].map(([t, c, d]) => (
                <div key={t} className="flex items-center gap-3">
                  <span className={`size-12 border-2 border-brand-deep bg-brand-soft ${c}`} />
                  <span className="leading-tight"><code className="block text-[13px] font-semibold">{t}</code><span className="text-xs text-dim">{c} · {d}</span></span>
                </div>
              ))}
            </div>
          </Panel>
        </Section>

        <Section id="type" title="Type" note="Geist for the interface. Anton, Archivo Black and Poppins for caption previews.">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel>
              <div className="flex flex-col divide-y divide-line">
                {TYPE.map(([name, spec, cls, sample]) => (
                  <div key={name} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                    <span className="text-xs text-dim">{name} <span className="text-faint">· {spec}</span></span>
                    <span className={`min-w-0 text-foreground ${cls}`}>{sample}</span>
                  </div>
                ))}
              </div>
            </Panel>
            <div className="grid grid-cols-3 gap-3">
              {CAPTION_FONTS.map(([name, cls]) => (
                <div key={name} className="flex flex-col gap-2">
                  <div className="@container grid aspect-[9/14] place-items-center rounded-lg bg-[linear-gradient(165deg,var(--frame-3),var(--frame)_70%)] px-2">
                    <p className={`text-center text-[14cqw] leading-[1.05] text-white uppercase [-webkit-text-stroke:5px_black] [paint-order:stroke_fill] ${cls}`}>
                      Chat <span className="text-brand">lost it</span>
                    </p>
                  </div>
                  <span className="text-center text-xs text-dim">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>

        <Section id="buttons" title="Buttons" note="Hover changes colour only.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Variants">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="primary"><ScissorsIcon />Make clips</Button>
                <Button variant="secondary"><UploadIcon />Upload a file</Button>
                <Button variant="ghost">Later</Button>
                <Button variant="danger"><Trash2Icon />Delete clips</Button>
                <Button variant="link">How to update</Button>
                <Button variant="primary" disabled>Making clips…</Button>
              </div>
            </Panel>
            <Panel title="Sizes and icon buttons">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="primary" size="sm">Small</Button>
                <Button variant="primary">Default</Button>
                <Button variant="primary" size="lg">Large</Button>
                <Separator orientation="vertical" className="h-8!" />
                <Tooltip>
                  <TooltipTrigger asChild><Button size="icon" aria-label="Settings"><SettingsIcon /></Button></TooltipTrigger>
                  <TooltipContent>Settings</TooltipContent>
                </Tooltip>
                <Button size="icon-sm" variant="ghost" aria-label="More"><MoreHorizontalIcon /></Button>
                <Button size="icon-lg" variant="primary" aria-label="Add a creator"><PlusIcon /></Button>
              </div>
            </Panel>
          </div>
        </Section>

        <Section id="badges" title="Badges and states" note="StatusBadge turns a state from the server into the right badge.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Badge variants">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>Idle</Badge>
                <Badge variant="brand">New</Badge>
                <Badge variant="ok"><CheckIcon />Connected</Badge>
                <Badge variant="warn">Not set up</Badge>
                <Badge variant="bad">Key rejected</Badge>
                <Badge variant="live">Live</Badge>
                <Badge variant="outline">Beta</Badge>
              </div>
            </Panel>
            <Panel title="StatusBadge">
              <div className="flex flex-wrap items-center gap-2">
                {["queued", "running", "rendering", "done", "error", "waiting", "recording", "posting", "posted"].map((s) => (
                  <StatusBadge key={s} state={s} />
                ))}
              </div>
            </Panel>
          </div>
        </Section>

        <Section id="tabs" title="Tabs" note="Pill is the top-bar style; the brand block slides to the active tab.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Pill">
              <Tabs defaultValue="clips">
                <TabsList variant="pill" aria-label="Creator sections">
                  <TabsTrigger value="clips"><ScissorsIcon />Clips<TabCount>24</TabCount></TabsTrigger>
                  <TabsTrigger value="setup"><SettingsIcon />Setup</TabsTrigger>
                  <TabsTrigger value="activity"><ClockIcon />Activity<TabCount>6</TabCount></TabsTrigger>
                </TabsList>
                <TabsContent value="clips" className="pt-2 text-dim">24 clips from 3 videos.</TabsContent>
                <TabsContent value="setup" className="pt-2 text-dim">Channels, caption style and posting.</TabsContent>
                <TabsContent value="activity" className="pt-2 text-dim">What happened on this creator lately.</TabsContent>
              </Tabs>
            </Panel>
            <Panel title="Default and line">
              <div className="flex flex-col gap-4">
                <Tabs defaultValue="week">
                  <TabsList>
                    <TabsTrigger value="day">Today</TabsTrigger>
                    <TabsTrigger value="week">This week</TabsTrigger>
                    <TabsTrigger value="month">This month</TabsTrigger>
                  </TabsList>
                </Tabs>
                <Tabs defaultValue="ai">
                  <TabsList variant="line">
                    <TabsTrigger value="profile">Profile</TabsTrigger>
                    <TabsTrigger value="ai">AI key</TabsTrigger>
                    <TabsTrigger value="apps">Connected apps</TabsTrigger>
                    <TabsTrigger value="storage">Storage</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </Panel>
          </div>
        </Section>

        <Section id="forms" title="Form controls">
          <Panel>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="g-link">Video link</Label>
                <div className="relative">
                  <Link2Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
                  <Input id="g-link" className="pl-9" placeholder="https://www.twitch.tv/videos/…" />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="g-model">AI model</Label>
                <Select defaultValue="flash">
                  <SelectTrigger id="g-model" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flash">Gemini 2.5 Flash</SelectItem>
                    <SelectItem value="pro">Gemini 2.5 Pro</SelectItem>
                    <SelectItem value="mini">GPT-4.1 mini</SelectItem>
                    <SelectItem value="local">Local model (Ollama)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="g-key">API key</Label>
                <Input id="g-key" type="password" defaultValue="not-a-real-key" aria-invalid />
                <p className="text-xs text-bad">That key was rejected. Check that you copied all of it.</p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="g-off">Disabled</Label>
                <Input id="g-off" disabled placeholder="Set by the server" />
              </div>
              <div className="flex flex-col gap-2 md:col-span-2">
                <Label htmlFor="g-prompt">Extra instructions for the AI</Label>
                <Textarea id="g-prompt" placeholder="Prefer funny moments over gameplay. Skip anything with music playing." />
              </div>
              <label className="flex cursor-pointer items-start gap-3">
                <Switch checked={captions} onCheckedChange={setCaptions} className="mt-0.5" />
                <span className="leading-snug">
                  <span className="block text-sm font-semibold">Burn in captions</span>
                  <span className="text-xs text-dim">Words appear on the clip as they are spoken.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox defaultChecked className="mt-0.5" />
                <span className="leading-snug">
                  <span className="block text-sm font-semibold">Post to YouTube Shorts when ready</span>
                  <span className="text-xs text-dim">Uses the channel connected in Settings.</span>
                </span>
              </label>
            </div>
          </Panel>
        </Section>

        <Section id="surfaces" title="Cards, alerts and progress">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>AI usage today</CardTitle>
                <CardDescription>Calls to Gemini 2.5 Flash since midnight.</CardDescription>
                <CardAction><Badge variant="ok">Ready</Badge></CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <span className="text-[28px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">142 calls</span>
                <span className="text-[13px] text-dim">318,400 tokens in · 22,950 out</span>
              </CardContent>
              <CardFooter className="justify-end"><Button size="sm" variant="ghost">See all usage</Button></CardFooter>
            </Card>
            <div className="flex flex-col gap-3">
              <Alert>
                <InfoIcon />
                <AlertTitle>A new version of ClipCrest is out</AlertTitle>
                <AlertDescription>3 updates since yours. Your clips stay where they are.</AlertDescription>
              </Alert>
              <Alert variant="destructive">
                <AlertTriangleIcon />
                <AlertTitle>The drive is almost full</AlertTitle>
                <AlertDescription>Free up space, or move ClipCrest's folder to a bigger drive.</AlertDescription>
              </Alert>
            </div>
            <Panel title="Progress and loading">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[13px]"><span>Getting the audio</span><span className="text-dim tabular-nums">100%</span></div>
                  <Progress value={100} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[13px]"><span>Finding the best moments</span><span className="text-dim tabular-nums">38%</span></div>
                  <Progress value={38} />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="aspect-video w-24 rounded-md" />
                  <div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-4/5" /><Skeleton className="h-3 w-1/2" /></div>
                </div>
              </div>
            </Panel>
          </div>
        </Section>

        <Section id="overlays" title="Dialogs, menus and toasts">
          <Panel>
            <div className="flex flex-wrap items-center gap-2.5">
              <Dialog>
                <DialogTrigger asChild><Button>Edit clip</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit clip</DialogTitle>
                    <DialogDescription>Change the hook and title. The clip is made again with the new captions.</DialogDescription>
                  </DialogHeader>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="d-hook">Hook</Label>
                    <Input id="d-hook" defaultValue="The 1v4 clutch" />
                  </div>
                  <DialogFooter>
                    <DialogClose asChild><Button>Cancel</Button></DialogClose>
                    <DialogClose asChild><Button variant="primary">Save and re-make</Button></DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="danger"><Trash2Icon />Delete 3 clips</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete 3 clips?</AlertDialogTitle>
                    <AlertDialogDescription>The clip files are removed from this computer. The original video stays.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep them</AlertDialogCancel>
                    <AlertDialogAction variant="danger">Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button><MoreHorizontalIcon />Clip actions</Button></DropdownMenuTrigger>
                <DropdownMenuContent className="w-52">
                  <DropdownMenuLabel>The 1v4 clutch</DropdownMenuLabel>
                  <DropdownMenuItem><DownloadIcon />Download</DropdownMenuItem>
                  <DropdownMenuItem><CalendarClockIcon />Schedule a post</DropdownMenuItem>
                  <DropdownMenuCheckboxItem checked={showFailed} onCheckedChange={setShowFailed}>Show failed clips</DropdownMenuCheckboxItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive"><Trash2Icon />Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Popover>
                <PopoverTrigger asChild><Button>Why this score?</Button></PopoverTrigger>
                <PopoverContent>
                  <PopoverHeader>
                    <PopoverTitle>Score 96</PopoverTitle>
                    <PopoverDescription>Chat messages tripled, the voice got louder, and the AI rated the moment a clear payoff.</PopoverDescription>
                  </PopoverHeader>
                </PopoverContent>
              </Popover>

              <Sheet>
                <SheetTrigger asChild><Button>Open a sheet</Button></SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Notifications</SheetTitle>
                    <SheetDescription>The latest from your creators.</SheetDescription>
                  </SheetHeader>
                  <div className="flex flex-col gap-1 px-4">
                    {["8 clips are ready from Mira Plays", "Dev Arcade went live on Kick", "A post to X failed: the account was disconnected"].map((t) => (
                      <div key={t} className="rounded-md p-2.5 text-[13px] transition-colors hover:bg-muted">{t}</div>
                    ))}
                  </div>
                  <SheetFooter><Button variant="secondary">Mark all as read</Button></SheetFooter>
                </SheetContent>
              </Sheet>

              <Separator orientation="vertical" className="h-8! max-sm:hidden" />
              <Button variant="primary" onClick={() => toast.success("8 clips are ready", { description: "Late-night ranked grind with chat" })}>Toast: done</Button>
              <Button onClick={() => toast.error("Could not fetch that link", { description: "The video is private or was removed." })}>Toast: error</Button>
              <Button variant="ghost" onClick={() => toast("Settings saved")}>Toast: plain</Button>
            </div>
          </Panel>
        </Section>

        <Section id="data" title="Table, avatars and scrolling">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Panel title="Scheduled posts">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-xs font-medium text-faint">Clip</TableHead>
                    <TableHead className="text-xs font-medium text-faint">Where</TableHead>
                    <TableHead className="text-xs font-medium text-faint">When</TableHead>
                    <TableHead className="text-xs font-medium text-faint">State</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {POSTS.map((p) => (
                    <TableRow key={p.clip}>
                      <TableCell className="font-semibold">{p.clip}</TableCell>
                      <TableCell className="text-dim">{p.where}</TableCell>
                      <TableCell className="text-dim tabular-nums">{p.when}</TableCell>
                      <TableCell><StatusBadge state={p.state} label={p.label} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
            <Panel title="Creators">
              <ScrollArea className="h-48 pr-3">
                <div className="flex flex-col">
                  {[["MP", "Mira Plays", "Twitch · live now", "live"], ["DA", "Dev Arcade", "Kick · 3 videos", ""], ["KC", "Kira Chats", "YouTube · waiting for live", "waiting"], ["RS", "Ravi Speedruns", "Twitch · 12 videos", ""], ["TN", "Tara Nights", "YouTube · 1 video", ""], ["BO", "Bo Builds", "Kick · new", ""]].map(([i, name, sub, st], n) => (
                    <div key={name}>
                      {n > 0 && <Separator />}
                      <div className="flex items-center gap-3 py-2.5">
                        <Avatar size="lg"><AvatarFallback className="bg-brand-soft font-bold text-brand-deep">{i}</AvatarFallback></Avatar>
                        <div className="min-w-0 flex-1 leading-tight">
                          <b className="block truncate text-sm font-semibold">{name}</b>
                          <span className="text-xs text-dim">{sub}</span>
                        </div>
                        {st && <StatusBadge state={st} />}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </Panel>
          </div>
        </Section>
      </div>
    </div>
  )
}
