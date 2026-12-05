import { useState, type FormEvent, type ReactNode } from "react"
import { useLocation, useNavigate } from "react-router"
import { cn } from "cn"
import { ArrowUpFromLineIcon, CircleAlertIcon, CopyIcon, PlusIcon, UnplugIcon, ZapIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { send } from "../api"
import { paths, viewOf } from "../paths"
import { refreshStatus, useServerDown, useStatus } from "../sync"
import { toast } from "../toast"
import type { Update } from "../types"

// The one banner under the top bar (APP-ERR-01..06, APP-UPD-01). At most one shows, in this order: ClipCrest
// stopped, ffmpeg missing, drive full, AI not answering, new version, email not confirmed, AI not set up.

function Bar({ icon, alert, children, tone = "info" }: { icon: ReactNode; alert?: boolean; children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <div
      role={alert ? "alert" : "status"}
      className={cn(
        "mx-4 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg py-3 pr-3 pl-4 text-sm @min-[640px]/main:mx-7 @min-[640px]/main:flex-nowrap [&_b]:font-semibold [&_code]:rounded [&_code]:bg-background/70 [&_code]:px-1 [&_code]:text-[13px] [&>svg]:size-[18px] [&>svg]:shrink-0",
        tone === "warn" ? "bg-warn-soft text-text [&>svg]:text-warn" : "bg-brand-soft text-text [&>svg]:text-brand-deep",
      )}
    >
      {icon}
      {children}
    </div>
  )
}

const Text = ({ children }: { children: ReactNode }) => <span className="min-w-0 flex-1">{children}</span>

function seenUpdate() {
  try {
    return localStorage.getItem("clipcrest_update_seen") || ""
  } catch {
    return ""
  }
}

export function Banner() {
  const status = useStatus()
  const navigate = useNavigate()
  const view = viewOf(useLocation().pathname)
  const [seen, setSeen] = useState(seenUpdate)
  const [how, setHow] = useState(false)
  const down = useServerDown()
  if (down) {
    return (
      <Bar alert tone="warn" icon={<UnplugIcon />}>
        <Text><b>ClipCrest stopped.</b> Start it again, or check the connection. This page reconnects by itself.</Text>
      </Bar>
    )
  }
  if (!status) return null
  const me = status.user, ai = status.ai, up = status.update
  const admin = !!me?.is_admin
  const later = () => {
    try {
      localStorage.setItem("clipcrest_update_seen", up?.latest || "")
    } catch {
      /* storage blocked (Q-27): hidden until the page reloads */
    }
    setSeen(up?.latest || "")
    setHow(false)
  }

  let bar: ReactNode = null
  if (status.no_ffmpeg) {
    bar = (
      <Bar alert tone="warn" icon={<CircleAlertIcon />}>
        <Text>
          <b>ClipCrest can't make clips yet: ffmpeg isn't installed on this computer.</b> Open a terminal, run <code>winget install Gyan.FFmpeg</code>{" "}
          (Mac: <code>brew install ffmpeg</code>, Linux: <code>sudo apt install ffmpeg</code>), then close ClipCrest and start it again.
        </Text>
      </Bar>
    )
  } else if (status.disk_full && view !== "settings") {
    bar = (
      <Bar alert tone="warn" icon={<CircleAlertIcon />}>
        <Text>
          <b>The drive ClipCrest saves to is almost full, so it can't take new videos.</b> Free up space on it, or move ClipCrest's folder to a bigger drive.
        </Text>
        {admin && <Button size="sm" variant="primary" onClick={() => navigate(paths.settings("storage"))}>Open Storage</Button>}
      </Bar>
    )
  } else if (ai?.problem && admin && view !== "settings") {
    bar = (
      <Bar tone="warn" icon={<CircleAlertIcon />}>
        <Text><b>The AI isn't answering.</b> {ai.problem} Until then, clips are picked by loudness.</Text>
        <Button size="sm" variant="primary" onClick={() => navigate(paths.settings("ai"))}>Open AI settings</Button>
      </Bar>
    )
  } else if (up && up.latest !== seen) {
    bar = (
      <Bar icon={<ArrowUpFromLineIcon />}>
        <Text>
          {up.restart ? (
            <><b>The new version is downloaded.</b> Close ClipCrest and start it again to use it.</>
          ) : (
            <>A new version of ClipCrest is out{up.behind ? <>: <b>{up.behind} update{up.behind === 1 ? "" : "s"}</b> since yours</> : null}.</>
          )}
        </Text>
        <Button size="sm" variant="primary" onClick={() => setHow(true)}>{up.restart ? "What's new" : "How to update"}</Button>
        <Button size="sm" variant="ghost" aria-label="Hide until the next version" onClick={later}>Later</Button>
      </Bar>
    )
  } else if (me && me.verified === false) {
    bar = <ConfirmEmail email={me.email} />
  } else if (ai && ai.ready === false && view !== "usage") {
    bar = (
      <Bar icon={<ZapIcon />}>
        <Text>
          {admin
            ? "Add your AI key to let the AI pick clips and write titles. Until then, clips are picked by loudness."
            : "The AI isn't set up on this server yet, so clips are picked by loudness."}
        </Text>
        {admin && view !== "settings" && (
          <Button size="sm" variant="primary" onClick={() => navigate(paths.settings("ai"))}><PlusIcon />Add AI key</Button>
        )}
      </Bar>
    )
  }

  return (
    <>
      {bar}
      {up && <UpdateDialog up={up} open={how} onOpenChange={setHow} onLater={later} />}
    </>
  )
}

/** "Confirm your email" with the code field (APP-ERR-05). */
function ConfirmEmail({ email }: { email: string }) {
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)

  const confirm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem("code") as HTMLInputElement
    setBusy(true)
    try {
      await send("/api/auth/verify-code", { code: input.value })
      await refreshStatus()
      toast("Email confirmed. You're ready to clip.", "ok")
    } catch (err) {
      toast((err as Error).message, "bad")
      setBusy(false)
      input.select()
    }
  }
  const resend = async () => {
    setSending(true)
    try {
      const r = await send<{ verified?: boolean; mail_ready?: boolean }>("/api/auth/resend-verification")
      if (r.verified) {
        await refreshStatus()
        toast("Your email is already confirmed.", "ok")
      } else {
        toast(r.mail_ready ? `New code sent to ${email}. Check your spam folder too.` : "Email isn't set up on this server yet, so the code was written to the server log.", r.mail_ready ? "ok" : "bad")
      }
    } catch (err) {
      toast((err as Error).message, "bad")
    }
    setSending(false)
  }

  return (
    <Bar icon={<CircleAlertIcon />}>
      <Text>Confirm your email to start clipping. We sent a 6-digit code to <b>{email}</b>.</Text>
      <form onSubmit={confirm} className="flex items-center gap-1.5">
        <Input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          placeholder="123456"
          aria-label="6-digit code"
          className="h-8 w-[110px] text-center tracking-[3px]"
        />
        <Button size="sm" type="submit" disabled={busy}>Confirm</Button>
      </form>
      <Button size="sm" disabled={sending} onClick={resend}>Send a new code</Button>
    </Bar>
  )
}

const AI_PROMPT =
  "Update this ClipCrest folder to the latest version from GitHub (git pull), keep my .env and data folder as they are, install any new requirements, and restart ClipCrest. Read AGENTS.md first: if this folder's path is long or inside a temporary or assistant workspace, ask me before moving it to a short folder like C:\\clipcrest, and never delete anything without asking."

function Command({ label, text }: { label: string; text: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast("Copied", "ok")
    } catch (e) {
      toast((e as Error).message, "bad")
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-[13px] font-semibold text-foreground">{label}</h3>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 rounded-md bg-muted px-2.5 py-2 text-xs break-words">{text}</code>
        <Button size="sm" type="button" onClick={copy}><CopyIcon />Copy</Button>
      </div>
    </div>
  )
}

/** What changed and how to update (APP-UPD-03). */
function UpdateDialog({ up, open, onOpenChange, onLater }: { up: Update; open: boolean; onOpenChange: (v: boolean) => void; onLater: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogTitle>{up.restart ? "The new version is ready" : "A new version of ClipCrest is out"}</DialogTitle>
        <DialogDescription className="text-foreground/80">
          {up.restart ? (
            <>The new files are already in the ClipCrest folder. <b>Close ClipCrest and start it again</b> to use them.</>
          ) : (
            <>
              You're on <b>{up.current}</b>.{" "}
              {up.behind ? `${up.behind} update${up.behind === 1 ? " has" : "s have"} been added since.` : "Newer changes have been added since."}
            </>
          )}{" "}
          Your settings, keys and clips stay as they are.
        </DialogDescription>
        {up.notes.length > 0 && (
          <ul className="grid max-h-[180px] list-disc gap-1 overflow-auto pl-[18px] text-[13px]">
            {up.notes.map((n, i) => (
              <li key={i}>{n.title} <small className="text-dim">{n.date}</small></li>
            ))}
          </ul>
        )}
        {!up.restart && (
          <>
            <Command label="Ask your AI coding assistant (Claude, Cursor, Copilot...)" text={AI_PROMPT} />
            <Command label="Or run it yourself, in the ClipCrest folder" text="git pull && pip install -r requirements.txt" />
          </>
        )}
        <p className="text-[13px] text-dim">
          {!up.restart && (
            <>Then stop ClipCrest and start it again. With Docker, run <code className="rounded bg-muted px-1">git pull && docker compose up -d --build</code> instead. </>
          )}
          <a className="font-medium text-brand-deep underline-offset-4 hover:underline" href={up.url} target="_blank" rel="noopener">See every change on GitHub</a>
        </p>
        <DialogFooter>
          <Button onClick={onLater}>Remind me next version</Button>
          <DialogClose asChild>
            <Button variant="primary" autoFocus>Got it</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
