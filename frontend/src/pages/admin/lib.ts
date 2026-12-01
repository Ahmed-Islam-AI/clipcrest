// What both admin pages (/admin and /admin/earn) share besides the frame: how they talk to the server, their
// messages, and the tab in the address.
import { useEffect, useState } from "react"
import { toast as sonner } from "sonner"
import { api, ApiError } from "@/app/api"

// ---------------------------------------------------------------- the server

/**
 * JSON from the server. When this person is no longer an admin, the server answers every admin address with its
 * own "Not Found": the page then leaves for the app (ADM-ERR-02). Other 404s, such as "No such account" for an
 * account another admin just deleted, are ordinary errors (Q-60). The Earn admin leaves too, instead of saying
 * "Not Found" after every click (Q-88).
 */
export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await api<T>(path, init)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404 && e.message === "Not Found") {
      location.replace("/app")
      return new Promise<never>(() => {}) // the page is going away: nothing more to show
    }
    throw e
  }
}

/** JSON in, JSON out. POST unless another method is given. */
export const send = <T,>(path: string, body?: unknown, method = "POST") =>
  call<T>(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) })

export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * A short message in the corner. "ok" is good news, "bad" a problem. The admin dashboard stacks them (3.2 s,
 * problems 7 s); the Earn admin shows one at a time for 4 s (`single`).
 */
export function say(msg: string, kind: "" | "ok" | "bad" = "", single = false) {
  if (single) sonner.dismiss()
  const o = { duration: single ? 4000 : kind === "bad" ? 7000 : 3200 }
  if (kind === "ok") sonner.success(msg, o)
  else if (kind === "bad") sonner.error(msg, o)
  else sonner(msg, o)
}

// ---------------------------------------------------------------- the address

/**
 * The open tab, read from the address: `<base>/<tab>`, the first tab when there is none. An unknown tab shows the
 * first one and the address is tidied to match (Q-71, Q-76, Q-99). Back and Forward move between tabs.
 */
export function useTab<T extends string>(base: string, tabs: readonly T[]) {
  const [tab, setTab] = useState(() => readTab(base, tabs))
  useEffect(() => {
    const back = () => setTab(readTab(base, tabs))
    addEventListener("popstate", back)
    return () => removeEventListener("popstate", back)
  }, [base, tabs])
  useEffect(() => {
    const want = tabHref(base, tabs, tab)
    if (location.pathname !== want) history.replaceState(null, "", want)
  }, [base, tabs, tab])
  /** Opens a tab. A new history entry only when the tab changes (Q-77). */
  const go = (t: T) => {
    if (location.pathname !== tabHref(base, tabs, t)) history.pushState(null, "", tabHref(base, tabs, t))
    setTab(t)
    document.getElementById("main")?.scrollTo(0, 0)
  }
  return { tab, go, href: (t: T) => tabHref(base, tabs, t) }
}

function readTab<T extends string>(base: string, tabs: readonly T[]) {
  const k = location.pathname.slice(base.length).split("/")[1] as T
  return tabs.includes(k) ? k : tabs[0]
}
const tabHref = <T extends string,>(base: string, tabs: readonly T[], t: T) => base + (t === tabs[0] ? "" : "/" + t)

/** Classes for the plain inputs and selects the admin pages use (native, so the browser's own checks work). */
export const field =
  "h-9.5 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm transition-colors outline-none placeholder:text-muted-foreground hover:border-faint focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
