import { useRef, useState, type FormEvent } from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import { AuthFrame, FormError } from "@/components/site/AuthFrame"
import { post, usePublic } from "@/components/site/site"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// One page for /login and /signup (AUTH-01): the address decides the words.
const up = location.pathname === "/signup"
document.title = up ? "Create your ClipCrest account" : "Sign in to ClipCrest"
const q = new URLSearchParams(location.search)
const next = q.get("next")
// Only a path on this site (AUTH-07): one "/", not "//" or "/\", no tabs or line breaks.
const dest = next && /^\/(?![/\\])[^\\\t\r\n]*$/.test(next) ? next : "/app"
const GOOGLE_FAILED = "Google sign-in didn't finish. Try again, or use your email."

export function Auth() {
  const pub = usePublic()
  const [err, setErr] = useState(q.get("error") === "google" ? GOOGLE_FAILED : "")
  const [bad, setBad] = useState<{ email?: boolean; password?: boolean }>({})
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const pw = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr("")
    setBad({})
    const f = new FormData(e.currentTarget)
    const email = String(f.get("email")).trim(), password = String(f.get("password"))
    if (!email || !password) {
      setBad({ email: !email, password: !password })
      return setErr("Enter your email and password.")
    }
    setBusy(true)
    try {
      await post(up ? "/api/auth/signup" : "/api/auth/login", { email, password, name: String(f.get("name") ?? "").trim() })
      location.href = dest
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }

  const described = (...ids: (string | false)[]) => ids.filter(Boolean).join(" ") || undefined

  return (
    <AuthFrame
      promise="Make clips free."
      highlight="Get paid for views."
      points={["A free clip maker that runs on your own PC", "Paid campaigns: earn for every 1,000 views", "Payouts straight to your UPI"]}
    >
      <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em]">{up ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 mb-6.5 text-base text-dim">{up ? "Start clipping in a couple of minutes." : "Sign in to get back to your clips."}</p>

      {pub?.google && (
        <>
          <Button asChild size="lg" className="w-full">
            <a href={"/auth/google/start?next=" + encodeURIComponent(dest)}>
              <GoogleMark />
              {up ? "Sign up with Google" : "Sign in with Google"}
            </a>
          </Button>
          <div className="my-5 flex items-center gap-3.5 text-[13px] text-faint before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            or use your email
          </div>
        </>
      )}

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {err && <FormError id="auth-err">{err}</FormError>}
        {up && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Your name</Label>
            <Input id="name" name="name" autoComplete="name" placeholder="What should we call you?" maxLength={80} className="h-11.5" />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="h-11.5"
            aria-invalid={bad.email || undefined} aria-describedby={described(!!err && "auth-err")}
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="password">Password</Label>
            {!up && (
              <a href="/reset" className="rounded-sm text-[13px] font-semibold text-brand-deep hover:underline">Forgot password?</a>
            )}
          </div>
          <div className="relative">
            <Input
              ref={pw} id="password" name="password" type={show ? "text" : "password"} required minLength={8} className="h-11.5 pr-12"
              autoComplete={up ? "new-password" : "current-password"} placeholder={up ? "Choose a password" : "Your password"}
              aria-invalid={bad.password || undefined} aria-describedby={described(up && "pw-hint", !!err && "auth-err")}
            />
            <Button
              type="button" variant="ghost" size="icon-sm" className="absolute top-1/2 right-1.5 -translate-y-1/2 text-faint aria-pressed:text-brand-deep"
              aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
              onClick={() => {
                setShow(!show)
                pw.current?.focus()
              }}
            >
              {show ? <EyeOffIcon /> : <EyeIcon />}
            </Button>
          </div>
          {up && <span id="pw-hint" className="text-[13px] text-faint">At least 8 characters.</span>}
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
          {up ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-3.5 text-center text-xs leading-normal text-faint">
        By continuing you agree to our <a href="/terms" className="rounded-sm text-dim underline hover:text-foreground">Terms</a> and{" "}
        <a href="/privacy" className="rounded-sm text-dim underline hover:text-foreground">Privacy Policy</a>.
      </p>
      <p className="mt-5.5 text-center text-[15px] text-dim">
        {up ? "Already have an account? " : "New to ClipCrest? "}
        <a href={up ? "/login" : "/signup"} className="rounded-sm font-semibold text-brand-deep hover:underline">
          {up ? "Sign in" : "Create an account"}
        </a>
      </p>
    </AuthFrame>
  )
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5!">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.6 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.7 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}
