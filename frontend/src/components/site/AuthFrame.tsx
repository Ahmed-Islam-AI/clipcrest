import type { ReactNode } from "react"
import { CircleCheckIcon } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { year } from "./site"

/** The sign-in and reset pages: a dark panel with a promise and three points on wide screens (AUTH-02, RST-03), and
 *  the form on a white card. Below 861px the panel gives way to a small logo above the form. */
export function AuthFrame({ promise, highlight, points, children }: {
  promise: string
  highlight: string
  points: string[]
  children: ReactNode
}) {
  return (
    <div className="grid min-h-svh bg-background min-[861px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] min-[861px]:bg-frame">
      <aside className="surface-frame flex min-h-svh flex-col justify-between px-12 py-10 text-frame-text max-[860px]:hidden">
        <a href="/" aria-label="ClipCrest home" className="self-start rounded-md">
          <Logo on="dark" className="h-9.5" />
        </a>
        <div>
          <p className="max-w-[440px] text-[clamp(30px,3.2vw,42px)] leading-[1.1] font-bold tracking-[-0.03em] text-white">
            {promise} <em className="text-brand not-italic">{highlight}</em>
          </p>
          <ul className="mt-7 flex flex-col gap-3.5 text-base text-frame-dim">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <CircleCheckIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <small className="text-[13px] text-frame-dim">
          © {year} ClipCrest · <a href="/privacy" className="rounded-sm hover:text-frame-text">Privacy</a> ·{" "}
          <a href="/terms" className="rounded-sm hover:text-frame-text">Terms</a>
        </small>
      </aside>
      <main className="grid place-items-center bg-background px-5 py-8 max-[860px]:min-h-svh min-[861px]:my-2 min-[861px]:mr-2 min-[861px]:rounded-xl">
        <div className="w-full max-w-[400px]">
          <a href="/" className="mb-7 inline-block rounded-md min-[861px]:hidden">
            <Logo className="h-8.5" />
          </a>
          {children}
        </div>
      </main>
    </div>
  )
}

/** The red box under a form's heading. Fields that it is about point at it with aria-describedby. */
export function FormError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div id={id} role="alert" className="rounded-lg bg-bad-soft px-3.5 py-2.75 text-sm font-medium text-bad">
      {children}
    </div>
  )
}
