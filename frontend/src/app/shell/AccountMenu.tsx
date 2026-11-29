import type { ReactNode } from "react"
import { useNavigate } from "react-router"
import { cn } from "cn"
import { ChartColumnIcon, LogOutIcon, MessageCircleIcon, PlayIcon, SettingsIcon } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { api, leave } from "../api"
import { tour } from "../flags"
import { paths } from "../paths"
import { useStatus } from "../sync"
import { openFeedback, toast } from "../toast"

function Item({ icon, children, onClick, danger }: { icon: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <DropdownMenuItem
      onSelect={onClick}
      className={cn(
        "cursor-pointer gap-2.5 px-2.5 py-2 transition-colors hover:bg-muted focus:bg-muted [&_svg]:size-4",
        danger ? "text-bad focus:text-bad [&_svg]:text-bad" : "text-foreground focus:text-foreground [&_svg]:text-dim",
      )}
    >
      {icon}
      {children}
    </DropdownMenuItem>
  )
}

/** The "me" button at the foot of the sidebar and its menu (APP-NAV-11, APP-ACCT). */
export function AccountMenu({ mini }: { mini: boolean }) {
  const status = useStatus()
  const navigate = useNavigate()
  const u = status?.user
  if (!u) return null
  const signIn = status.accounts !== false
  const L = status.links
  const signOut = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" })
      leave()
    } catch (e) {
      toast((e as Error).message, "bad")
    }
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md p-1 text-left transition-colors outline-none hover:bg-frame-2 focus-visible:outline-2 focus-visible:outline-ring aria-expanded:bg-frame-2",
            mini && "flex-none",
          )}
        >
          <Avatar className="size-[30px] after:hidden" aria-hidden>
            {u.photo ? <AvatarImage src={`/api/me/photo?v=${u.photo}`} alt="" /> : null}
            <AvatarFallback className="bg-brand text-xs font-bold text-brand-ink">{(u.name || "?")[0].toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className={mini ? "sr-only" : "flex min-w-0 flex-col leading-tight"}>
            <b className="truncate text-[13px] font-semibold text-frame-text">{signIn ? u.name : "Settings"}</b>
            <span className="truncate text-xs text-frame-dim">{signIn ? u.email : "AI key, connected apps"}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" aria-label="Account" className="w-60 p-1.5">
        {signIn && (
          <div className="mb-1 border-b border-line px-2.5 pt-2 pb-2.5">
            <b className="block text-[13px] font-semibold text-foreground">{u.name}</b>
            <span className="text-xs break-words text-faint">{u.email}</span>
          </div>
        )}
        <Item icon={<SettingsIcon />} onClick={() => navigate(paths.settings())}>Settings</Item>
        <Item icon={<ChartColumnIcon />} onClick={() => navigate(paths.usage)}>AI usage</Item>
        <Item icon={<PlayIcon />} onClick={tour.open}>Take the tour</Item>
        {(L?.repo || L?.follow) && <Item icon={<MessageCircleIcon />} onClick={() => void openFeedback()}>Send feedback</Item>}
        {signIn && <Item icon={<LogOutIcon />} danger onClick={() => void signOut()}>Sign out</Item>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
