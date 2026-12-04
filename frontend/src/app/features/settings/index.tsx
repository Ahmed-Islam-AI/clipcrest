// Settings (APP-SET): the section links on the left, the section on the right. The router has already checked that
// the tab in the address is one this user may see (settingsTabs()).
import { useEffect, useRef, type ComponentType } from "react"
import { Link, useParams } from "react-router"
import { cn } from "cn"
import { FolderIcon, LockIcon, PlugIcon, UserIcon, ZapIcon } from "lucide-react"
import { PageBody } from "@/app/shell/bits"
import { paths, settingsTabs } from "../../paths"
import { useStatus } from "../../sync"
import { ProfileSection, SecuritySection } from "./account"
import { AiSection } from "./ai"
import { AppsSection } from "./apps"
import { StorageSection } from "./storage"

const SECTIONS: Record<string, [ComponentType<{ className?: string }>, ComponentType]> = {
  ai: [ZapIcon, AiSection],
  profile: [UserIcon, ProfileSection],
  security: [LockIcon, SecuritySection],
  apps: [PlugIcon, AppsSection],
  storage: [FolderIcon, StorageSection],
}

export default function Settings() {
  const { tab = "" } = useParams()
  const tabs = settingsTabs(useStatus())
  const Section = SECTIONS[tab]?.[1]
  const nav = useRef<HTMLElement>(null)
  // On a phone the section links scroll sideways: keep the open one in view. Again once the fonts are in, because
  // the links get wider then. scroll-px-6 keeps a margin from the edge.
  useEffect(() => {
    const show = () => nav.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
    show()
    document.fonts?.ready.then(show)
  }, [tab])

  return (
    <PageBody>
      <div className="grid items-start gap-6 @min-[760px]/main:grid-cols-[240px_minmax(0,1fr)] @min-[760px]/main:gap-8">
        <nav
          ref={nav}
          aria-label="Settings sections"
          className="-mx-4 flex scroll-px-6 gap-1 overflow-x-auto px-4 pb-1 @min-[640px]/main:-mx-8 @min-[640px]/main:px-8 @min-[760px]/main:sticky @min-[760px]/main:top-[76px] @min-[760px]/main:mx-0 @min-[760px]/main:flex-col @min-[760px]/main:overflow-visible @min-[760px]/main:p-0"
        >
          {tabs.map((t) => {
            const Icon = SECTIONS[t.key][0]
            const on = t.key === tab
            return (
              <Link
                key={t.key}
                to={paths.settings(t.key)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-start gap-3 rounded-[10px] px-3 py-2.5 text-dim transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring",
                  on ? "bg-brand-soft" : "hover:bg-muted",
                )}
              >
                <Icon className={cn("mt-0.5 size-[18px] shrink-0", on && "text-brand-deep")} />
                <span className="min-w-0">
                  <b className={cn("block text-sm font-semibold whitespace-nowrap", on ? "text-brand-ink" : "text-foreground")}>{t.label}</b>
                  <small className="hidden text-xs leading-snug text-faint @min-[760px]/main:block">{t.hint}</small>
                </span>
              </Link>
            )
          })}
        </nav>
        <div className="min-w-0">{Section && <Section />}</div>
      </div>
    </PageBody>
  )
}
