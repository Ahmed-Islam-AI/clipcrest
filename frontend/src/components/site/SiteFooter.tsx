import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import { REPO, year } from "./site"

type Link = [label: string, href: string, external?: boolean]

/** The dark footer of the landing and legal pages (LAND-18, LEGAL-06). The Earn link shows only when `earnUrl` is
 *  given. Signed-in visitors get "Open ClipCrest" instead of "Sign up" (Q-24). */
export function SiteFooter({ earnUrl, signedIn }: { earnUrl?: string | null; signedIn?: boolean }) {
  const cols: [title: string, links: Link[]][] = [
    ["Product", [
      ...(earnUrl ? [["Earn: paid campaigns", earnUrl] as Link] : []),
      ["How it works", "/#how"],
      ["Features", "/#features"],
      ["Live clipping", "/#live"],
      ["Open source", REPO, true],
      ["FAQ", "/#faq"],
    ]],
    ["Get started", [["Create an account", "/signup"], ["Sign in", "/login"], ["Reset password", "/reset"]]],
    ["Legal", [["Terms of Service", "/terms"], ["Privacy Policy", "/privacy"], ["Acceptable Use", "/acceptable-use"]]],
  ]
  return (
    <footer className="surface-frame bg-frame pt-14 pb-7 text-sm text-frame-dim">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="col-span-full md:col-span-1">
            <a href="/" aria-label="ClipCrest home" className="inline-block rounded-md">
              <Logo on="dark" className="h-7.5" />
            </a>
            <p className="mt-3.5 mb-4.5 max-w-[300px] leading-relaxed">
              AI clipping for Twitch, Kick and YouTube streams. Captioned vertical clips while the stream is still live. Free and open source.
            </p>
            <Button asChild variant="primary">
              {signedIn ? <a href="/app">Open ClipCrest</a> : <a href="/signup">Sign up</a>}
            </Button>
          </div>
          {cols.map(([title, links]) => (
            <div key={title}>
              <h2 className="mt-1 mb-3.5 text-[13px] font-semibold text-frame-text">{title}</h2>
              <ul className="flex flex-col gap-2.5">
                {links.map(([label, href, external]) => (
                  <li key={label}>
                    <a
                      href={href}
                      {...(external && { target: "_blank", rel: "noopener" })}
                      className="rounded-sm transition-colors hover:text-brand"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-11 flex flex-wrap justify-between gap-3 border-t border-frame-line pt-5 text-[13px]">
          <span>© {year} ClipCrest</span>
          <span>Free and open source.</span>
        </div>
      </div>
    </footer>
  )
}
