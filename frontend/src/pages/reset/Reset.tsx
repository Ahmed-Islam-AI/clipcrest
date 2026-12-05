import { useState, type FormEvent } from "react"
import { AuthFrame, FormError } from "@/components/site/AuthFrame"
import { post } from "@/components/site/site"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// /reset asks for a reset link (RST-01); /reset?t=<token>, the link from the email, chooses a new password (RST-02).
const token = new URLSearchParams(location.search).get("t")

export function Reset() {
  return (
    <AuthFrame
      promise="Clips from every stream,"
      highlight="without watching all of it."
      points={[
        "Records live streams and clips them as they happen",
        "Vertical shorts with word-by-word captions and a hook",
        "Free and open source: runs on your own AI key",
      ]}
    >
      {token ? <ChooseNew token={token} /> : <AskForLink />}
      <p className="mt-5.5 text-center text-[15px]">
        <a href="/login" className="rounded-sm font-semibold text-brand-deep hover:underline">Back to sign in</a>
      </p>
    </AuthFrame>
  )
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em]">{title}</h1>
      <p className="mt-2 mb-6.5 text-base text-dim">{text}</p>
    </>
  )
}

function AskForLink() {
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr("")
    const email = String(new FormData(e.currentTarget).get("email")).trim()
    if (!email) return setErr("Enter your email.")
    setBusy(true)
    try {
      await post("/api/auth/forgot", { email })
      setSent(true)
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <Heading title="Reset your password" text="Enter the email you signed up with and we'll send you a link to choose a new password." />
      {sent ? (
        <div role="status" className="rounded-lg bg-good-soft px-4 py-3.5 text-[15px] leading-normal text-good">
          If there's an account for that email, a reset link is on its way. It works for one hour. Check your spam folder if you don't see it.
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          {err && <FormError id="ask-err">{err}</FormError>}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="h-11.5"
              aria-invalid={!!err || undefined} aria-describedby={err ? "ask-err" : undefined}
            />
          </div>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>Send reset link</Button>
        </form>
      )}
    </>
  )
}

function ChooseNew({ token }: { token: string }) {
  const [err, setErr] = useState<{ text: string; field?: "pw" | "pw2" } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr(null)
    const f = new FormData(e.currentTarget), a = String(f.get("pw")), b = String(f.get("pw2"))
    if (a.length < 8) return setErr({ text: "Use at least 8 characters.", field: "pw" })
    if (a !== b) return setErr({ text: "The two passwords don't match.", field: "pw2" })
    setBusy(true)
    try {
      await post("/api/auth/reset", { token, password: a })
      location.href = "/app"
    } catch (x) {
      setErr({ text: (x as Error).message })
      setBusy(false)
    }
  }

  const about = (field: "pw" | "pw2") => (err && (!err.field || err.field === field) ? "set-err" : undefined)
  return (
    <>
      <Heading title="Choose a new password" text="You'll be signed in, and signed out everywhere else." />
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {err && <FormError id="set-err">{err.text}</FormError>}
        <div className="flex flex-col gap-2">
          <Label htmlFor="pw">New password</Label>
          <Input
            id="pw" name="pw" type="password" autoComplete="new-password" required minLength={8} className="h-11.5"
            aria-invalid={err?.field === "pw" || undefined} aria-describedby={["pw-hint", about("pw")].filter(Boolean).join(" ")}
          />
          <span id="pw-hint" className="text-[13px] text-faint">At least 8 characters.</span>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="pw2">Type it again</Label>
          <Input
            id="pw2" name="pw2" type="password" autoComplete="new-password" required minLength={8} className="h-11.5"
            aria-invalid={err?.field === "pw2" || undefined} aria-describedby={about("pw2")}
          />
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>Save new password</Button>
      </form>
    </>
  )
}
