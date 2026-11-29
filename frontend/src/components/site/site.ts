// What the public pages (landing, sign-in, reset, legal) ask the server. These addresses are open to everyone, so
// they use plain fetch: the app's api() would send a 401 to /login, which a public page must never do.
import { useQuery } from "@tanstack/react-query"
import { OFFLINE } from "@/app/api"

/** GET /api/public: what this server has (Google sign-in, Earn, the download). */
export type Public = {
  google: boolean
  mail: boolean
  verify_email: boolean
  earn_only: boolean
  download_url: string
  earn_url: string | null
  contact: string
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(path, { credentials: "same-origin" })
  if (!r.ok) throw new Error(r.statusText)
  return r.json() as Promise<T>
}

const once = { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } as const

/** Undefined until the server answers, and if it never does: the page then shows its signed-out, no-Earn version. */
export function usePublic() {
  return useQuery({ queryKey: ["public"], queryFn: () => getJson<Public>("/api/public"), ...once }).data
}

/** Whether someone is signed in. With sign-in off this is always true: every visitor is the built-in owner. */
export function useSignedIn() {
  return !!useQuery({ queryKey: ["me"], queryFn: () => getJson<{ user: unknown }>("/api/auth/me"), ...once }).data?.user
}

/** Sends a sign-in form. Throws the server's reason in plain words, as the old pages did. */
export async function post(path: string, body: unknown) {
  let r: Response
  try {
    r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  } catch {
    throw new Error(OFFLINE) // the old pages showed the browser's own "Failed to fetch" (Q-12)
  }
  const d = (await r.json().catch(() => ({}))) as { detail?: unknown }
  if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : "Something went wrong. Try again.")
}

export const REPO = "https://github.com/Ahmed-Islam-AI/clipcrest"
export const year = new Date().getFullYear()
