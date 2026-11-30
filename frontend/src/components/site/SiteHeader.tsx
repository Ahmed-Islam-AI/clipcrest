import type { ReactNode } from "react"
import { cn } from "cn"
import { Logo } from "@/components/brand/Logo"

/** The white bar at the top of the landing and legal pages: the logo (to /) and whatever the page puts after it.
 *  `line` shows the thin line under it (the landing page shows it only once the page has scrolled). */
export function SiteHeader({ line = true, className, children }: { line?: boolean; className?: string; children?: ReactNode }) {
  return (
    <header className={cn("sticky top-0 z-20 border-b bg-background transition-colors", line ? "border-line" : "border-transparent")}>
      <div className={cn("mx-auto flex items-center gap-4 px-4 sm:px-6", className)}>
        <a href="/" aria-label="ClipCrest home" className="shrink-0 rounded-md">
          <Logo className="h-8" />
        </a>
        {children}
      </div>
    </header>
  )
}
