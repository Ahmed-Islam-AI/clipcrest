import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Outlet, useLocation, useNavigate } from "react-router"
import { cn } from "cn"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import NewCreatorDialog from "../features/creators/NewCreatorDialog"
import Tour from "../features/settings/Tour"
import { drawer } from "../flags"
import { viewOf } from "../paths"
import { useSyncEngine } from "../sync"
import { toast } from "../toast"
import { Banner } from "./Banner"
import { useNoticePopups } from "./notices"
import { ConfirmHost } from "./ConfirmHost"
import { Sidebar } from "./Sidebar"
import { Topbar } from "./Topbar"

const PHONE = "(max-width: 899.98px)"
const usePhone = () =>
  useSyncExternalStore(
    (f) => {
      const m = matchMedia(PHONE)
      m.addEventListener("change", f)
      return () => m.removeEventListener("change", f)
    },
    () => matchMedia(PHONE).matches,
  )

function readMini() {
  try {
    return !!localStorage.getItem("mini")
  } catch {
    return false
  }
}

let started = false // the one-time start-up steps run once per page load, not once per React mount

/** The frame around every view: sidebar (or drawer on phones), top bar, banner, and the view itself (APP-SHELL-01). */
export function AppShell() {
  const ready = useSyncEngine()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const view = viewOf(pathname)
  const bare = view === "editor" // the clip editor gets the whole window: no sidebar on wide screens
  const phone = usePhone()
  const open = drawer.useOpen()
  const [mini, setMini] = useState(readMini)
  const [stuck, setStuck] = useState(false)
  const main = useRef<HTMLElement>(null)
  useNoticePopups(ready)

  const toggle = () => {
    setMini(!mini)
    try {
      localStorage.setItem("mini", mini ? "" : "1")
    } catch {
      /* storage blocked (Q-27): only this visit remembers */
    }
  }

  // One-time messages in the address (APP-ROUTE-10), then the link handed over from the landing page (APP-ROUTE-11).
  useEffect(() => {
    if (started) return
    started = true
    const q = new URLSearchParams(location.search)
    const say = (msg: string | null, kind: "ok" | "bad") => setTimeout(() => toast(msg, kind), 300)
    if (q.get("connected") || q.get("connect_error")) say(q.get("connected") ? `${q.get("name") || q.get("connected")} is connected. Pick it in a creator's Setup to post there.` : q.get("connect_error"), q.get("connected") ? "ok" : "bad")
    if (q.get("verified")) say("Email confirmed. You're ready to clip.", "ok")
    if (q.get("verify_error")) say(q.get("verify_error"), "bad")
    if (["connected", "connect_error", "verified", "verify_error"].some((k) => q.has(k))) navigate({ pathname: location.pathname.replace(/^\/app/, "") || "/", search: "" }, { replace: true })
    let link = null
    try {
      link = sessionStorage.getItem("clipcrest_link") // Home's composer takes it out and fills the link box
    } catch {
      /* storage blocked (Q-27) */
    }
    if (link) navigate("/")
  }, [navigate])

  // A new view starts at the top, closes the drawer (APP-NAV-13). Switching tabs inside a view keeps the scroll.
  useEffect(() => {
    main.current?.scrollTo(0, 0)
    drawer.close()
  }, [view])

  // A trailing slash is accepted, and tidied away.
  useEffect(() => {
    if (pathname.length > 1 && pathname.endsWith("/")) navigate(pathname.replace(/\/+$/, "") || "/", { replace: true })
  }, [pathname, navigate])

  return (
    <div className="flex h-svh overflow-hidden bg-background min-[900px]:bg-frame">
      <aside
        aria-label="Sidebar"
        className={cn("surface-frame hidden shrink-0 bg-frame text-frame-text transition-[width] duration-200", !bare && "min-[900px]:block", mini ? "w-[76px]" : "w-60")}
      >
        {!phone && !bare && <Sidebar mini={mini} onToggle={toggle} />}
      </aside>

      <Sheet open={open && phone} onOpenChange={drawer.set}>
        <SheetContent side="left" showCloseButton={false} className="surface-frame border-frame-line bg-frame p-0 text-frame-text data-[side=left]:w-[280px]">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">ClipCrest sections and your creators</SheetDescription>
          <aside aria-label="Sidebar" className="h-full">
            <Sidebar mini={false} />
          </aside>
        </SheetContent>
      </Sheet>

      <main
        id="main"
        ref={main}
        onScroll={(e) => setStuck(e.currentTarget.scrollTop > 4)}
        className={cn("@container/main min-w-0 flex-1 overflow-y-auto bg-background [scrollbar-gutter:stable] min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:rounded-xl", bare && "min-[900px]:ml-2")}
      >
        <Topbar stuck={stuck} ready={ready} />
        <Banner />
        {ready && <Outlet />}
      </main>

      <ConfirmHost />
      <NewCreatorDialog />
      {ready && <Tour />}{/* its first start waits for the first view to be drawn, then half a second, as before */}
    </div>
  )
}
