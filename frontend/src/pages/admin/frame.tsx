// The frame both admin pages share (/admin and /admin/earn): the dark sidebar and the light content card of the
// app. The app's own shell is tied to its router and its /api/status data, so the admin pages have this small copy
// of its look instead. Their shared helpers are in lib.ts.
import type { ComponentType, MouseEvent, ReactNode } from "react"
import { cn } from "cn"
import { Logo } from "@/components/brand/Logo"

// ---------------------------------------------------------------- the frame

type Icon = ComponentType<{ className?: string }>

/**
 * One sidebar row: a link, or a button when it has `onClick` and no `href`. `count` is a badge, already written
 * out. `onGo` opens a tab inside the page; Ctrl-, Cmd- or middle-clicking the link still opens a new browser tab
 * (Q-67).
 */
export function NavItem({ icon: I, label, href, on, count, onGo, onClick, newTab }: {
  icon: Icon; label: string; href?: string; on?: boolean; count?: string; onGo?: () => void; onClick?: () => void; newTab?: boolean
}) {
  const cls = cn(
    "flex h-[34px] shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium whitespace-nowrap no-underline transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring min-[900px]:w-full",
    on ? "bg-brand font-semibold text-brand-ink hover:bg-brand-hi" : "text-frame-text hover:bg-frame-2 [&>svg]:text-frame-dim",
  )
  const body = (
    <>
      <I className="size-[17px] shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {!!count && (
        <span className={cn("rounded-full px-2 py-px text-[11px] font-semibold tabular-nums", on ? "bg-brand-ink/15 text-brand-ink" : "bg-frame-text/10 text-frame-text")}>
          {count}
        </span>
      )}
    </>
  )
  if (!href) return <button type="button" onClick={onClick} className={cls}>{body}</button>
  const click = (e: MouseEvent) => {
    if (!onGo || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onGo()
  }
  return (
    <a href={href} onClick={click} className={cls} aria-current={on ? "page" : undefined} {...(newTab ? { target: "_blank", rel: "noopener" } : {})}>
      {body}
    </a>
  )
}

/**
 * The page: the sidebar (logo, a heading, the tabs, the links at the foot) and the content card with its top bar
 * (title, subtitle, buttons). On phones (under 900px) the sidebar is a block at the top whose tabs and links scroll
 * sideways, and the whole page scrolls.
 */
export function Frame({ navLabel, heading, nav, foot, title, subtitle, actions, children }: {
  navLabel: string; heading: string; nav: ReactNode; foot: ReactNode; title: string; subtitle: string; actions?: ReactNode; children: ReactNode
}) {
  return (
    <div className="min-h-svh bg-frame min-[900px]:flex min-[900px]:h-svh min-[900px]:overflow-hidden">
      <aside aria-label="Sidebar" className="surface-frame flex flex-col gap-2 px-3 pt-3 pb-2 text-frame-text min-[900px]:w-60 min-[900px]:shrink-0 min-[900px]:gap-0 min-[900px]:px-2.5 min-[900px]:pt-3.5 min-[900px]:pb-3">
        <div className="pl-1 min-[900px]:pb-5 min-[900px]:pl-1.5"><Logo on="dark" className="h-7 min-[900px]:h-8" /></div>
        <nav aria-label={navLabel} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] min-[900px]:mx-0 min-[900px]:flex-1 min-[900px]:flex-col min-[900px]:gap-0.5 min-[900px]:overflow-y-auto min-[900px]:px-0">
          <h4 className="hidden px-2.5 pt-3.5 pb-1 text-xs font-medium text-frame-dim min-[900px]:block">{heading}</h4>
          {nav}
        </nav>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] min-[900px]:mx-0 min-[900px]:flex-col min-[900px]:gap-0.5 min-[900px]:border-t min-[900px]:border-frame-line min-[900px]:px-0 min-[900px]:pt-3">
          {foot}
        </div>
      </aside>

      <main id="main" className="mx-2 mb-2 min-w-0 rounded-xl bg-background min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:ml-0 min-[900px]:flex-1 min-[900px]:overflow-y-auto min-[900px]:[scrollbar-gutter:stable]">
        <header className="sticky top-0 z-10 flex min-h-[62px] flex-wrap items-center gap-x-3 gap-y-2 rounded-t-xl border-b border-line bg-background px-4 py-2.5 min-[640px]:px-7">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold tracking-[-0.01em] text-foreground">{title}</h1>
            {subtitle && <p className="text-[13px] text-dim">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
        <div className="flex max-w-[1320px] flex-col gap-4 px-4 pt-4 pb-14 min-[640px]:px-7 min-[640px]:pt-5.5">{children}</div>
      </main>
    </div>
  )
}

// ---------------------------------------------------------------- pieces both pages use

export function Card({ title, sub, aside, children, className }: { title?: ReactNode; sub?: ReactNode; aside?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-line bg-background p-4 min-[640px]:p-5", className)}>
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3.5">
          <div>
            {title && <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>}
            {sub && <p className="text-[13px] text-dim">{sub}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}

/** The dashed box for "nothing here". */
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-2 px-5 py-10 text-center text-dim">
      <b className="mb-0.5 block text-[15px] font-semibold text-foreground">{title}</b>
      {children}
    </div>
  )
}

/** A row of buttons where one is chosen (the old "segment"). */
export function Segment<T extends string>({ value, options, onChange, label }: {
  value: T; options: { k: T; label: ReactNode }[]; onChange: (k: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-0.5 overflow-x-auto rounded-[11px] bg-muted p-[3px] [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={o.k}
          type="button"
          aria-pressed={value === o.k}
          onClick={() => onChange(o.k)}
          className={cn(
            "h-8 shrink-0 cursor-pointer rounded-md px-3 text-[13px] font-semibold whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring",
            value === o.k ? "bg-brand text-brand-ink" : "text-dim hover:bg-line hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
