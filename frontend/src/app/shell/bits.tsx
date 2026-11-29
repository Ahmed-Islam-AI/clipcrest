import type { ReactNode } from "react"
import { cn } from "cn"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { avatarUrl, fmtK, hasPic, isOnAir, liveOn, PLATFORM_NAMES } from "../creator"
import type { Creator } from "../types"

// Pieces the shell draws that the views use too.

/** A view's content: centred, at most 1280px wide, with the page's side and bottom spacing. */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex max-w-[1280px] flex-col gap-7 px-4 pt-5 pb-16 @min-[640px]/main:px-8 @min-[640px]/main:pt-7", className)}>
      {children}
    </div>
  )
}

/**
 * A creator's round picture, or the first letter of their name. A red ring while recording or live.
 * `on` is for the highlighted sidebar item; `big` is the 42px one in the top bar.
 */
export function CreatorAvatar({ c, on, big, className }: { c: Creator; on?: boolean; big?: boolean; className?: string }) {
  const ring = isOnAir(c)
  return (
    <Avatar
      aria-hidden
      className={cn(
        "after:hidden",
        big ? "size-[42px] max-[560px]:size-9" : "size-[22px]",
        ring && (big ? "border-2 border-live p-0.5" : "border-[1.5px] border-live p-px"),
        className,
      )}
    >
      {hasPic(c) && <AvatarImage src={avatarUrl(c)} alt="" />}
      <AvatarFallback
        className={cn(
          "font-bold",
          big ? "bg-brand-soft text-[15px] text-brand-deep" : on ? "bg-brand-ink text-[10px] text-brand" : "bg-brand/20 text-[10px] text-brand-hi",
        )}
      >
        {(c.name || "?")[0].toUpperCase()}
      </AvatarFallback>
    </Avatar>
  )
}

/** Under a creator's name in the top bar: recording, live where, no channel yet, or offline (APP-TOP-03). */
export function CreatorStatus({ c, className }: { c: Creator; className?: string }) {
  if (c.live_job) return <Badge variant="live" className={className}>Recording</Badge>
  const on = liveOn(c)
  if (on.length) {
    const [k, p] = on[0]
    return (
      <Badge variant="bad" className={className}>
        <span aria-hidden className="size-1.5 animate-live rounded-full bg-current" />
        Live on {PLATFORM_NAMES[k] ?? k}{p.viewers ? ` · ${fmtK(p.viewers)} watching` : ""}
      </Badge>
    )
  }
  if (!Object.keys(c.channels ?? {}).length) return <Badge className={className}>No channel yet</Badge>
  return (
    <Badge className={className}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      Offline{c.auto_watch ? " · records when live" : ""}
    </Badge>
  )
}
