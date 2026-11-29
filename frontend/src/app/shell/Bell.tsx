import { useRef, useState } from "react"
import { useNavigate } from "react-router"
import { BellIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { api } from "../api"
import { useStatus } from "../sync"
import { ago, follow, kindIcon, markRead, type List } from "./notices"

/** The bell, its unread count and its panel (APP-BELL-01..06, APP-NAV-12). */
export function Bell() {
  const unread = useStatus()?.unread ?? 0
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<List | string | null>(null) // null: loading; a string: the error

  const timer = useRef(0)

  const load = async () => {
    try {
      const d = await api<List>("/api/notifications")
      setList(d)
      return d
    } catch (e) {
      setList((e as Error).message)
    }
  }
  const toggle = (v: boolean) => {
    setOpen(v)
    clearTimeout(timer.current)
    if (!v) return
    setList(null) // "Loading…" each time it opens
    load().then((d) => {
      if (d?.unread) timer.current = window.setTimeout(markRead, 1500) // seen: read 1.5 seconds after the panel opens
    })
  }

  const readAll = async () => {
    await markRead()
    await load() // Q-06: the old page closed the panel here; the list is refreshed instead
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          title="Notifications"
          aria-label={`Notifications${unread ? `, ${unread} new` : ""}`}
          aria-haspopup="dialog"
          className="relative text-frame-dim hover:bg-frame-2 hover:text-frame-text aria-expanded:bg-frame-2 aria-expanded:text-frame-text"
        >
          <BellIcon />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full border-2 border-frame bg-live px-1 text-[10px] leading-none font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="end"
        sideOffset={14}
        collisionPadding={12}
        aria-label="Notifications"
        className="max-h-[min(520px,calc(100svh-100px))] w-[360px] max-w-[calc(100vw-24px)] gap-0 overflow-hidden p-0"
      >
        <div className="flex items-center gap-2 px-4 pt-3.5 pb-2.5">
          <h3 className="flex-1 text-[15px] font-semibold text-foreground">Notifications</h3>
          {typeof list === "object" && list?.unread ? (
            <Button variant="ghost" size="sm" className="h-7 px-1.5 text-xs" onClick={readAll}>Mark all as read</Button>
          ) : null}
        </div>
        {list === null ? (
          <p className="px-5 pt-7 pb-8 text-center text-[13px] text-faint">Loading…</p>
        ) : typeof list === "string" ? (
          <p className="px-5 pt-7 pb-8 text-center text-[13px] text-faint">{list}</p>
        ) : list.items.length ? (
          <div className="overflow-y-auto px-1.5 pb-1.5 [scrollbar-width:thin]">
            {list.items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  toggle(false)
                  follow(n.link || "", navigate)
                }}
                className="flex w-full cursor-pointer gap-3 rounded-[10px] p-2.5 text-left transition-colors outline-none hover:bg-muted focus-visible:bg-muted"
              >
                {kindIcon(n.kind)}
                <span className="min-w-0 flex-1">
                  <b className="block text-[13px] leading-snug font-semibold text-foreground">
                    {n.title}
                    {!n.read && <span aria-label="new" className="ml-1.5 inline-block size-[7px] rounded-full bg-brand align-middle" />}
                  </b>
                  {n.body && <span className="mt-0.5 block text-xs break-words text-dim">{n.body}</span>}
                  <small className="mt-[3px] block text-[11px] text-faint">{ago(n.t)}</small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="px-5 pt-7 pb-8 text-center text-[13px] text-faint">
            <BellIcon className="mx-auto mb-2 size-7 text-line-2" aria-hidden />
            Nothing yet. Recordings, finished clips and posts that need a look show up here.
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}
