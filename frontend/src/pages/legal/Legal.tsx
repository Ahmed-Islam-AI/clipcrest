import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "cn"
import { SiteFooter } from "@/components/site/SiteFooter"
import { SiteHeader } from "@/components/site/SiteHeader"
import { useSignedIn } from "@/components/site/site"

const TITLES = { terms: "Terms of Service", privacy: "Privacy Policy", "acceptable-use": "Acceptable Use Policy" }
type Page = keyof typeof TITLES
const TABS: [Page, string][] = [["terms", "Terms"], ["privacy", "Privacy"], ["acceptable-use", "Acceptable use"]]

const isPage = (p: unknown): p is Page => typeof p === "string" && Object.hasOwn(TITLES, p)
const fromPath = () => location.pathname.slice(1)

function show(page: Page) {
  document.body.dataset.page = page // legal.css shows that article
  document.title = TITLES[page] + " | ClipCrest"
}

/** The three policies (LEGAL-01..06). Their text is static HTML in legal.html, filled in by the server; this page
 *  adds the header and footer around it and switches between them without reloading. */
export function Legal() {
  const [page, setPage] = useState<Page>(() => {
    const p = fromPath(), served = document.body.dataset.page
    return isPage(p) ? p : isPage(served) ? served : "terms"
  })
  const signedIn = useSignedIn()
  const main = useRef<HTMLElement>(null)

  // Move the server-filled policies into <main>. React never draws children there, so it leaves them alone.
  useLayoutEffect(() => {
    const docs = document.getElementById("legal-docs")
    if (docs && main.current && docs.parentNode !== main.current) main.current.append(docs)
  }, [])

  useLayoutEffect(() => show(page), [page])

  // Any link to one of the three (header, text or footer) switches in place (LEGAL-04). Ctrl, Cmd, Shift or Alt
  // opens it the normal way. Back and Forward work.
  useEffect(() => {
    const go = (p: Page) => {
      setPage(p)
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    }
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.("a[href]")
      const p = a?.getAttribute("href")?.replace(/^\//, "")
      if (!isPage(p) || a?.getAttribute("target")) return
      e.preventDefault()
      if (p !== fromPath()) history.pushState({ page: p }, "", "/" + p)
      go(p)
    }
    const back = () => {
      const p = fromPath()
      if (isPage(p)) go(p)
    }
    document.addEventListener("click", click)
    addEventListener("popstate", back)
    return () => {
      document.removeEventListener("click", click)
      removeEventListener("popstate", back)
    }
  }, [])

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader className="max-w-[860px] flex-wrap gap-x-4.5 gap-y-2 py-3">
        <nav aria-label="Legal pages" className="ml-auto flex max-w-full gap-0.5 overflow-x-auto rounded-[11px] bg-muted p-[3px] [scrollbar-width:none]">
          {TABS.map(([p, label]) => (
            <a
              key={p}
              href={"/" + p}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors",
                p === page ? "bg-brand text-brand-ink" : "text-dim hover:bg-line hover:text-foreground",
              )}
            >
              {label}
            </a>
          ))}
        </nav>
      </SiteHeader>
      <main ref={main} className="mx-auto w-full max-w-[860px] flex-1 px-5 pt-10 pb-20" />
      <SiteFooter signedIn={signedIn} />
    </div>
  )
}
