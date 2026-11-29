import { useEffect, useRef } from "react"
import { useNavigate, type NavigateFunction } from "react-router"
import { toast as sonner } from "sonner"
import { cn } from "cn"
import { BellIcon, CircleAlertIcon, CircleUserRoundIcon, MessageCircleIcon, RadioIcon, ScissorsIcon, XIcon } from "lucide-react"
import { api, send } from "../api"
import { patchStatus, useStatus } from "../sync"
import type { Notice } from "../types"

// Notifications: what the bell's panel and the pop-ups share, and the pop-ups themselves.

export type List = { unread: number; items: Notice[] }

const ICON: Record<string, typeof BellIcon> = {
  live: RadioIcon, clips: ScissorsIcon, post: CircleAlertIcon, fail: CircleAlertIcon, account: CircleUserRoundIcon, feedback: MessageCircleIcon,
}
const TINT: Record<string, string> = {
  live: "bg-bad-soft text-live", post: "bg-bad-soft text-bad", fail: "bg-bad-soft text-bad", clips: "bg-good-soft text-good", expiry: "bg-warn-soft text-warn",
}

/** The round icon for a notification's kind. */
export function kindIcon(kind: string) {
  const I = ICON[kind] ?? BellIcon
  return (
    <i className={cn("grid size-8 shrink-0 place-items-center rounded-[9px] not-italic", TINT[kind] ?? "bg-brand-soft text-brand-deep")}>
      <I className="size-4" aria-hidden />
    </i>
  )
}

export function ago(t: number) {
  const s = Date.now() / 1000 - t
  if (s < 60) return "just now"
  if (s < 3600) return Math.floor(s / 60) + " min ago"
  if (s < 86400) return Math.floor(s / 3600) + " h ago"
  return new Date(t * 1000).toLocaleDateString([], { day: "numeric", month: "short" })
}

/** A notification's link: inside the app it opens that view in the page; any other site path loads that page. */
export function follow(link: string, navigate: NavigateFunction) {
  if (link === "/app" || link.startsWith("/app/") || link.startsWith("/app?") || link.startsWith("/app#")) navigate(link.slice(4) || "/")
  else if (link.startsWith("/")) location.href = link
}

export async function markRead() {
  try {
    await send("/api/notifications/read")
    patchStatus({ unread: 0 })
  } catch {
    /* the badge stays; nothing else to do */
  }
}

// ---------------------------------------------------------------- pop-ups for new notifications (APP-BELL-07)

let chimeCtx: AudioContext | null = null
/** Two soft notes, A5 then E6. Browsers may keep it silent until the page has been clicked once. */
function chime() {
  try {
    chimeCtx ??= new AudioContext()
    const c = chimeCtx, now = c.currentTime
    for (const [f, d] of [[880, 0], [1318.5, 0.11]]) {
      const o = c.createOscillator(), g = c.createGain()
      o.type = "sine"
      o.frequency.value = f
      g.gain.setValueAtTime(0, now + d)
      g.gain.linearRampToValueAtTime(0.08, now + d + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.5)
      o.connect(g).connect(c.destination)
      o.start(now + d)
      o.stop(now + d + 0.55)
    }
  } catch {
    /* no sound */
  }
}

function readLast() {
  try {
    return Number(localStorage.getItem("lastNotice") || 0)
  } catch {
    return 0
  }
}
function writeLast(n: number) {
  try {
    localStorage.setItem("lastNotice", String(n))
  } catch {
    /* storage blocked (Q-27) */
  }
}

let checking = false // one check at a time (React runs effects twice in development)

function popUp(n: Notice, navigate: NavigateFunction) {
  sonner.custom(
    (id) => (
      <div
        role="status"
        onClick={() => {
          sonner.dismiss(id)
          follow(n.link || "", navigate)
        }}
        className="flex w-[356px] max-w-full cursor-pointer items-start gap-3 rounded-xl border border-line bg-background p-3 text-left"
      >
        {kindIcon(n.kind)}
        <span className="min-w-0 flex-1">
          <b className="block text-[13px] leading-snug font-semibold text-foreground">{n.title}</b>
          {n.body && <span className="mt-0.5 block text-xs break-words text-dim">{n.body}</span>}
        </span>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={(e) => {
            e.stopPropagation()
            sonner.dismiss(id)
          }}
          className="grid size-[22px] shrink-0 cursor-pointer place-items-center rounded-md text-faint transition-colors hover:bg-muted hover:text-foreground"
        >
          <XIcon className="size-3" />
        </button>
      </div>
    ),
    { duration: 7000 },
  )
}

/**
 * New notifications pop up as cards with a chime. Checked at start (the first time ever only the newest id is
 * stored, so old ones are not replayed) and then every 15 seconds while there are unread ones. At most the 3 newest.
 */
export function useNoticePopups(ready: boolean) {
  const navigate = useNavigate()
  const unread = useStatus()?.unread ?? 0
  const unreadRef = useRef(unread)
  useEffect(() => {
    unreadRef.current = unread
  })

  useEffect(() => {
    if (!ready) return
    let last = readLast()
    const check = async (first: boolean) => {
      if (checking || (!first && !unreadRef.current)) return
      checking = true
      try {
        const d = await api<List>("/api/notifications")
        const top = d.items.reduce((m, n) => Math.max(m, n.id), 0)
        if (first && !last) {
          last = top
          writeLast(top)
          return
        }
        const fresh = d.items.filter((n) => n.id > last && !n.read).reverse().slice(-3)
        if (fresh.length) {
          fresh.forEach((n) => popUp(n, navigate))
          chime()
        }
        last = Math.max(last, top)
        writeLast(last)
      } catch {
        /* quiet, like all polling */
      } finally {
        checking = false
      }
    }
    check(true)
    const t = window.setInterval(() => check(false), 15000)
    return () => clearInterval(t)
  }, [ready, navigate])
}
