import type { SVGProps } from "react"
import { CircleUserRoundIcon } from "lucide-react"

// Site logos for the GitHub and "Follow me" buttons. Lucide has no brand logos, so these are the old page's own.
type P = SVGProps<SVGSVGElement>
const svg = (viewBox: string, body: React.ReactNode) => (p: P) => (
  <svg viewBox={viewBox} fill="currentColor" aria-hidden {...p}>{body}</svg>
)

export const GitHubIcon = svg("0 0 16 16", <path fillRule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />)
export const LinkedInIcon = svg("0 0 24 24", <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />)
export const YouTubeIcon = svg("0 0 24 24", <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" />)
export const XLogoIcon = svg("0 0 24 24", <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />)
export const InstagramIcon = svg("0 0 256 256", <>
  <rect x="32" y="32" width="192" height="192" rx="56" fill="none" stroke="currentColor" strokeWidth="18" />
  <circle cx="128" cy="128" r="42" fill="none" stroke="currentColor" strokeWidth="18" />
  <circle cx="184" cy="72" r="13" />
</>)

/** Which site a "Follow me" link goes to, so its button shows that site's logo and name. */
export function followSite(url: string): { name: string; Icon: (p: P) => React.ReactNode } {
  let h = ""
  try {
    h = new URL(url).hostname.toLowerCase()
  } catch {
    /* not an address: no site */
  }
  const sites: [RegExp, string, (p: P) => React.ReactNode][] = [
    [/(^|\.)linkedin\.com$/, "LinkedIn", LinkedInIcon],
    [/(^|\.)instagram\.com$/, "Instagram", InstagramIcon],
    [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube", YouTubeIcon],
    [/(^|\.)github\.com$/, "GitHub", GitHubIcon],
    [/(^|\.)(x|twitter)\.com$/, "X", XLogoIcon],
  ]
  const f = sites.find(([re]) => re.test(h))
  return f ? { name: f[1], Icon: f[2] } : { name: "", Icon: CircleUserRoundIcon }
}
