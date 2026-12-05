import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react"
import { cn } from "cn"
import {
  ArrowRightIcon, ChartColumnIcon, CircleCheckIcon, CopyIcon, DownloadIcon, FilmIcon, Link2Icon, MenuIcon,
  MessageSquareTextIcon, PlusIcon, RadioIcon, ScissorsIcon, SendIcon, UploadIcon, XIcon, ZapIcon,
} from "lucide-react"
import { GradientAscii } from "@/components/brand/GradientAscii"
import { SiteFooter } from "@/components/site/SiteFooter"
import { SiteHeader } from "@/components/site/SiteHeader"
import { REPO, usePublic, useSignedIn } from "@/components/site/site"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

// The public marketing page (LAND-01..19), at /clip-maker always and at / with sign-in on. The search tags, the
// JSON-LD and the download address are in landing.html, where the server fills them in.

// Earn-only websites send the link bars and upload buttons to the free download (LAND-14). The server writes the
// address into landing.html; /api/public's download_url wins when it has one.
const DOWNLOAD = document.querySelector<HTMLMetaElement>('meta[name="download"]')?.content ?? ""

const WHO: [who: string, pain: string, fix: string, from: string, to: string][] = [
  ["Clippers", "A streamer is live for six hours and the campaign pays per view. The clip that wins is the one posted first.", "ClipCrest records the stream, checks it as often as every minute and has captioned clips ready while the stream is still going. You pick, post and move to the next creator.", "Six-hour live streams", "Clips ready before it ends"],
  ["Streamers", "The best moment of a four-hour stream is somewhere in the VOD. Finding it the next morning is the job nobody wants.", "Paste the link. The moments with the strongest hooks and reactions come back cut, captioned and ranked, ready for Shorts and Reels while the stream is still fresh.", "Multi-hour VODs", "Highlights ranked by score"],
  ["Podcasters", "Ninety minutes recorded, two clips posted. The rest of the episode never leaves the feed it was published in.", "Every episode comes back as a set of captioned vertical clips, each scored, so the week's posts are chosen in a minute instead of an afternoon of scrubbing.", "60 to 120 minute episodes", "A scored set of clips per episode"],
  ["Agencies", "Ten creators, ten streams a week, one editor. Clipping is what every client asks for and the thing that does not scale.", "Give each creator their own workspace with its own style and posting rules. One server looks after all of them.", "Client streams and recordings", "A workspace of clips per client"],
  ["Marketing teams", "Webinars and product demos are recorded, filed and forgotten. Turning them into social content never makes it onto a sprint.", "The recording goes in the same afternoon and a set of captioned clips comes out, each with a title and description already written.", "Webinars and demos", "Social clips, the same afternoon"],
]

// Keep in step with the FAQPage JSON-LD in landing.html (LAND-01, LAND-16).
const FAQ: [q: string, a: string][] = [
  ["Is ClipCrest free?", "Yes. ClipCrest is free and open source. You run it on your own computer or server, and there are no plans or fees."],
  ["Which AI does it use?", "Your own. Add an API key for Gemini, OpenAI, Grok, Claude or OpenRouter, or point it at a local model. Whatever the AI costs is between you and that provider."],
  ["What happens without an AI key?", "ClipCrest still makes clips, picking the loudest moments that have speech in them. Add a key and the AI chooses the moments and writes the hooks and titles."],
  ["Which videos work best?", "Anything with people talking and reacting: live streams, gaming VODs, podcasts, interviews. Links can be from YouTube, Twitch or Kick, or you can upload a video file. Captions are written from English speech."],
  ["How long are the clips, and what shape?", "Vertical 9:16, the shape Shorts, Reels and TikTok use. They run 15 to 60 seconds by default and you can set your own range. Choose a blurred fill, a zoomed frame or a centre crop."],
  ["Can I change a clip afterwards?", "Yes. Open any clip to trim the start and end, rewrite the hook and title, or switch caption style and layout, then re-make it."],
  ["Can I clip any streamer?", "ClipCrest is a tool. You are responsible for having the right to clip and post a creator's content; most clipping programs ask you to follow the creator's own rules."],
]

const PLATFORMS: [string, string[]][] = [
  ["Clips from", ["YouTube", "Twitch", "Kick", "Your own video files"]],
  ["Posts straight to", ["YouTube Shorts", "Instagram Reels"]],
]
const EQ = [30, 67, 34, 71, 38, 75, 42, 79, 46, 83, 50, 87, 54, 91, 58, 95, 62, 99, 66, 33, 70, 37, 74, 41, 78, 45, 82, 49]
const wrap = "mx-auto w-full max-w-[1180px] px-4 sm:px-6"
const vars = (v: Record<string, string | number>) => v as CSSProperties
const newTab = { target: "_blank", rel: "noopener" } as const

/** Blocks with data-reveal rise into view once they are near the screen (LAND-19). Checked on scroll, on resize, by
 *  an observer and on a timer, so none can stay hidden. Runs again when `key` changes, for blocks drawn later. */
function useReveal(key: unknown) {
  useEffect(() => {
    let waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in])")]
    const io = new IntersectionObserver(() => check(), { threshold: [0, 0.1] })
    const timer = setInterval(() => check(), 400)
    const stop = () => {
      clearInterval(timer)
      io.disconnect()
      removeEventListener("scroll", check)
      removeEventListener("resize", check)
    }
    function check() {
      const h = innerHeight || document.documentElement.clientHeight
      waiting = waiting.filter((e) => {
        if (e.getBoundingClientRect().top >= h * 0.92) return true
        e.dataset.in = ""
        return false
      })
      if (!waiting.length) stop()
    }
    waiting.forEach((e) => io.observe(e))
    addEventListener("scroll", check, { passive: true })
    addEventListener("resize", check)
    check()
    return stop
  }, [key])
}

export function Landing() {
  const pub = usePublic()
  const signedIn = useSignedIn()
  const earn = pub?.earn_url ?? null // Earn pieces only when this server has Earn (LAND-03)
  const earnOnly = !!pub?.earn_only
  const dl = pub?.download_url || DOWNLOAD
  useReveal(`${!!pub}${signedIn}`)

  // the link bars remember the link for the app, then sign up, or go straight in when signed in (LAND-05)
  const submitLink = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const v = String(new FormData(e.currentTarget).get("link") ?? "").trim()
    try {
      if (v) sessionStorage.setItem("clipcrest_link", v)
    } catch {
      /* storage blocked: the app just opens without the link */
    }
    location.href = signedIn ? "/app" : "/signup"
  }
  const downloads = (
    <>
      <Button asChild variant="primary" className="h-14.5 rounded-full px-7.5 text-[17px]">
        <a href={dl} {...newTab}>Download free <ArrowRightIcon /></a>
      </Button>
      <Button asChild className="h-14.5 rounded-full px-6 text-base">
        <a href={dl} {...newTab}>How to install</a>
      </Button>
    </>
  )

  return (
    <>
      <Header earn={earn} earnOnly={earnOnly} dl={dl} signedIn={signedIn} />
      <main className="overflow-x-clip">
        {/* ---------------------------------------------------------------- hero (LAND-04..08) */}
        <div className="relative overflow-hidden pt-7 max-[960px]:pt-8">
          <div className="relative">
            <GradientAscii className="pointer-events-none absolute inset-x-0 top-6 -bottom-64 z-0 select-none [mask-image:linear-gradient(to_bottom,transparent_0%,black_14%,black_70%,transparent_100%)]" />
            <div className="relative z-10 mx-auto max-w-[820px] px-4 text-center sm:px-6">
              {earn && <Announce href={earn} />}
              <h1 data-reveal style={vars({ "--d": ".05s" })} className="text-[clamp(30px,3.7vw,46px)] leading-[1.08] font-semibold tracking-[-0.045em]">
                Clip live streams{" "}
                <span className="mt-[.08em] inline-block rounded-[.24em] bg-brand px-[.22em] pb-[.06em] text-brand-ink">while they are still live</span>
              </h1>
              <p data-reveal style={vars({ "--d": ".12s" })} className="mx-auto mt-3 mb-4.5 max-w-[520px] text-base text-dim">
                Add a streamer once. ClipCrest records the stream, finds the best moments and hands you captioned vertical clips while it is still live. Replays work too.
              </p>
              <div data-reveal style={vars({ "--d": ".2s" })} className="flex flex-wrap items-center justify-center gap-2.5">
                {earnOnly ? downloads : (
                  <>
                    <LinkBar onSubmit={submitLink} />
                    <span className="text-[15px] text-faint max-[560px]:hidden">or</span>
                    <Button asChild className="h-14.5 rounded-full px-5.5 text-[15px] max-[560px]:h-12.5 max-[560px]:w-full">
                      <a href={signedIn ? "/app" : "/signup"}><UploadIcon />Upload a video</a>
                    </Button>
                  </>
                )}
              </div>
              <div data-reveal style={vars({ "--d": ".28s" })} className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[13px] text-dim">
                {["Free and open source", "Uses your own AI key", "Runs on your own PC"].map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5"><CircleCheckIcon aria-hidden className="size-4 text-good" />{t}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="relative z-[1] mx-auto mt-7 flex max-w-[820px] items-end justify-center gap-4 px-4 pb-11 max-[960px]:gap-2.5 sm:px-6">
            <Phone src="demo-bounce" who="Kai Cenat" what="GTA 6 reaction" d=".1s" />
            <Phone src="demo-hype" who="IShowSpeed" what="on GTA 6" d=".18s" mid />
            <Phone src="demo-clean" who="GTA 6 trailer" what="stream reaction" d=".26s" />
          </div>
          <p className="relative z-[1] -mt-10 px-4 pb-9 text-center text-[13px] text-faint">
            Example clips made with ClipCrest from public streams, credited to the creators. Not affiliated with or endorsed by them.
          </p>
        </div>

        {earn && (
          <div className="surface-frame bg-frame py-3.5">
            <div className={wrap}>
              <a href={earn} className="group flex flex-wrap items-center gap-3.5 rounded-md text-[15px] text-frame-text">
                <NewPill />
                <span><b className="font-semibold text-white">Earn with ClipCrest.</b> Join paid clipping campaigns, post from your own accounts and get paid per 1,000 views, straight to UPI.</span>
                <span className="ml-auto font-semibold text-brand transition-colors group-hover:text-white">See campaigns →</span>
              </a>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- platforms (LAND-09) */}
        <div className="border-t border-line">
          <div className="flex flex-wrap justify-center gap-x-16 gap-y-6 px-6 pt-6 pb-6.5">
            {PLATFORMS.map(([label, names]) => (
              <div key={label} className="flex flex-wrap items-center justify-center gap-x-6.5 gap-y-2">
                <p className="text-sm text-faint">{label}</p>
                {names.map((n) => <span key={n} className="text-xl font-semibold tracking-[-0.01em] text-dim">{n}</span>)}
              </div>
            ))}
          </div>
        </div>

        {/* ---------------------------------------------------------------- open source (LAND-10) */}
        <section id="open" className="surface-frame scroll-mt-22 bg-frame py-14 text-frame-text max-[960px]:py-11">
          <div className={wrap}>
            <Kicker className="text-brand">Open source</Kicker>
            <H2 className="max-w-[760px] text-white" rest={<span className="text-brand">Runs on your own machine, with your own AI key.</span>}>Free to use.</H2>
            <Sub className="text-frame-dim">ClipCrest is free and open source. Install it on your computer, add an API key for the AI you like, and every feature is yours: no plans, no seats and no limits.</Sub>
            <div data-reveal className="mt-7.5 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-frame-line max-[960px]:grid-cols-1">
              {([
                ["Free", "and open source", <><a href={REPO} {...newTab} className="rounded-sm underline underline-offset-3 hover:text-frame-text">Read the code</a>, change it, host it yourself.</>],
                ["Your key", "any AI you like", "Gemini, OpenAI, Grok, Claude, OpenRouter, or a local model."],
                ["Your PC", "your data", "Speech is transcribed on your own machine. Videos and clips stay there."],
              ] as [string, string, ReactNode][]).map(([big, small, text]) => (
                <div key={big} className="bg-frame-2 px-6 py-5.5">
                  <b className="block text-[34px] leading-none font-semibold tracking-[-0.04em] text-white">
                    {big}<small className="ml-1.5 text-base font-medium tracking-normal text-frame-dim">{small}</small>
                  </b>
                  <span className="mt-3 block text-[15px] text-frame-dim">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- how it works (LAND-11) */}
        <section id="how" className="scroll-mt-22 py-16 max-[960px]:py-12">
          <div className={wrap}>
            <Kicker>How it works</Kicker>
            <H2 rest="to a folder of clips.">Three steps from a stream</H2>
            <div className="relative mt-9 before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-line max-[960px]:before:left-5">
              <Step n="01" title="Paste a link, upload, or add a streamer" text="Drop in a YouTube, Twitch or Kick link, or upload a video file. For live streams, add the streamer's channel once and ClipCrest records when they go live. Pick a caption style and how long clips should be.">
                <Mock>
                  <MockLabel>Video to clips</MockLabel>
                  <div className="mb-2.5 flex h-11 items-center gap-2.5 rounded-lg border border-line px-3 text-faint"><Link2Icon className="size-4.5" />Paste a YouTube, Twitch or Kick link</div>
                  <div className="mb-3.5 flex items-center justify-center gap-2 rounded-lg border border-dashed border-line-2 p-4 text-faint"><UploadIcon className="size-4.5" />Or upload your video</div>
                  <MockLabel>Caption style</MockLabel>
                  <div className="mb-3.5 flex gap-2">
                    {["Bounce", "Hype", "Clean"].map((s, i) => (
                      <span key={s} className={cn("grid h-9 flex-1 place-items-center rounded-lg border font-medium", i ? "border-line text-dim" : "border-brand-line bg-brand-soft text-brand-deep")}>{s}</span>
                    ))}
                  </div>
                  <div className="flex h-11 items-center justify-center gap-2 rounded-lg bg-brand font-semibold text-brand-ink"><ScissorsIcon className="size-4.5" />Make clips</div>
                </Mock>
              </Step>
              <Step n="02" title="The AI finds the moments" text="The whole recording is transcribed, the strongest moments are picked and scored, and each one is cut into a vertical clip with captions timed to the voice. A 15-minute video takes about two minutes. Long streams hand over their first clips after about two.">
                <Mock>
                  <MockLabel>Making your clips</MockLabel>
                  <div className="mb-1.5 flex flex-col gap-2.5">
                    {["Getting the audio", "Writing the transcript", "Finding the best moments", "Making the clips"].map((t, i) => (
                      <div key={t} style={vars({ "--i": i })} className="lp-tick flex items-center gap-2.5 text-faint">
                        <i className="size-4.5 shrink-0 rounded-full border-2 border-line-2" />{t}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-muted"><i className="lp-meter block h-full rounded-full bg-brand" /></div>
                </Mock>
              </Step>
              <Step n="03" title="Download, post, or keep editing" text="Every clip arrives captioned, scored, and with a hook, title, description and hashtags written for it. Trim it, change the style, download it, or queue it to post. Each video keeps its own set of clips to come back to.">
                <div className="grid w-full max-w-[440px] grid-cols-[150px_1fr] items-center gap-4 rounded-xl border border-line-2 bg-background p-4.5 text-sm max-[560px]:grid-cols-[110px_1fr]">
                  <LazyVideo />
                  <div aria-hidden className="flex flex-col gap-2">
                    {([[DownloadIcon, "Download"], [CopyIcon, "Copy post text"], [SendIcon, "Post"]] as const).map(([Icon, t]) => (
                      <span key={t} className={cn("flex h-10 items-center gap-2 rounded-lg border px-3 font-medium", t === "Post" ? "border-brand bg-brand text-brand-ink" : "border-line")}>
                        <Icon className="size-4.5" />{t}
                      </span>
                    ))}
                  </div>
                </div>
              </Step>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- features (LAND-13) */}
        <section id="features" className="scroll-mt-22 pb-16 max-[960px]:pb-12">
          <div className={wrap}>
            <Kicker>Features</Kicker>
            <H2 rest="that eat your week.">The parts of clipping</H2>
            <div className="mt-8 grid grid-cols-2 gap-3.5 max-[960px]:grid-cols-1">
              <Cell title="Scored by two separate judges" text="One AI reads only what was said. Another sees only how loud the streamer got and how busy chat was. During a live stream, a clip is made when both agree, so you get moments, not filler.">
                <div className="flex flex-wrap items-center gap-2.5">
                  <FlowBox icon={MessageSquareTextIcon} title="Words judge" note="reads what was said" />
                  <b className="font-normal text-faint">+</b>
                  <FlowBox icon={ChartColumnIcon} title="Reaction judge" note="loudness and chat" />
                  <ArrowRightIcon aria-hidden className="size-4 text-faint" />
                  <FlowBox icon={ScissorsIcon} title="Clip" note="when both agree" hot />
                </div>
              </Cell>
              <Cell d=".08s" title="Captions, styled once" text="Word-by-word captions are burned into every clip, with the key words highlighted and a hook line on top. Pick one of three styles per creator and every clip follows it.">
                <div className="flex gap-2.5">
                  {["demo-bounce", "demo-hype", "demo-clean"].map((s) => (
                    <img key={s} src={`/brand/${s}.jpg`} alt="A clip with captions made by ClipCrest" loading="lazy" className="aspect-[9/16] min-w-0 flex-1 rounded-md bg-frame object-cover" />
                  ))}
                </div>
              </Cell>
              <Cell id="live" title="Clips while they are still live" text="Add a streamer's channel and ClipCrest can start recording by itself when they go live. It keeps the last stretch of stream, checks it as often as every minute, and has clips ready before the stream ends.">
                <div className="flex items-center gap-2.5 text-[13px] text-dim">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-live px-2.25 py-0.5 text-xs font-semibold text-white"><i className="size-1.5 animate-live rounded-full bg-white" />Live</span>
                  Records the stream and checks it as often as every minute
                </div>
                <div aria-hidden className="lp-eq flex h-13 items-end gap-[3px]">
                  {EQ.map((h, i) => <i key={i} style={vars({ "--i": i, "--h": h + "%" })} className="flex-1 rounded-[2px] bg-brand" />)}
                </div>
              </Cell>
              <Cell d=".08s" title="Every AI call accounted for" text="Each time the AI works it is listed under one of these, with the creator, the video and the tokens used, so you always know what your key is doing.">
                <div className="lp-ledger flex flex-col text-[13px]">
                  {([[FilmIcon, "Video: finding clips"], [MessageSquareTextIcon, "Live: words judge"], [RadioIcon, "Live: reaction judge"], [ZapIcon, "Hand clip: title and hook"]] as const).map(([Icon, t], i) => (
                    <div key={t} style={vars({ "--i": i })} className="flex items-center gap-2.5 border-t border-line-2 py-2 text-foreground first:border-t-0">
                      <Icon aria-hidden className="size-4.5 text-brand-deep" />{t}
                    </div>
                  ))}
                </div>
              </Cell>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- who it's for (LAND-15) */}
        <section id="for" className="scroll-mt-22 pb-16 max-[960px]:pb-12">
          <div className={wrap}>
            <H2 rest="and no time to cut it.">Built for anyone with long footage</H2>
            <Tabs defaultValue="Clippers" className="mt-6 gap-5.5">
              <div data-reveal className="min-w-0">
                <TabsList variant="pill" aria-label="Who ClipCrest is for">
                  {WHO.map(([who]) => <TabsTrigger key={who} value={who}>{who}</TabsTrigger>)}
                </TabsList>
              </div>
              {WHO.map(([who, pain, fix, from, to]) => (
                <TabsContent key={who} value={who} className="grid grid-cols-[1.25fr_.75fr] items-center gap-9 rounded-xl border border-line p-7 duration-500 animate-in fade-in slide-in-from-bottom-3 max-[960px]:grid-cols-1 max-[960px]:gap-6 max-[960px]:p-6.5">
                  <div>
                    <p className="mb-3 text-[15px] font-semibold text-brand-deep">{who}</p>
                    <p className="text-xl leading-[1.3] font-medium tracking-[-0.02em]">{pain}</p>
                    <p className="mt-4 text-base text-dim">{fix}</p>
                  </div>
                  <div className="flex flex-col gap-3.5 rounded-lg bg-muted p-5.5">
                    <div><small className="mb-0.5 block text-[13px] font-medium text-faint">From</small><b className="text-[17px] font-semibold">{from}</b></div>
                    <ArrowRightIcon aria-hidden className="size-4.5 text-brand-deep" />
                    <div><small className="mb-0.5 block text-[13px] font-medium text-faint">To</small><b className="text-[17px] font-semibold">{to}</b></div>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </div>
        </section>

        {/* ---------------------------------------------------------------- FAQ (LAND-16) */}
        <section id="faq" className="scroll-mt-22 pb-16 max-[960px]:pb-12">
          <div className={cn(wrap, "grid grid-cols-[.8fr_1.2fr] gap-10 max-[960px]:grid-cols-1 max-[960px]:gap-6")}>
            <div data-reveal>
              <Kicker>FAQ</Kicker>
              <h2 className={h2}>Got any <span className="text-faint">questions left?</span></h2>
              <p className="mt-2.5 max-w-[600px] text-base text-dim">The things people ask before they run their first stream through ClipCrest.</p>
            </div>
            <div data-reveal style={vars({ "--d": ".08s" })}>
              {FAQ.map(([q, a], i) => (
                <details key={q} open={i === 0} className="group border-t border-line py-3.5 last:border-b">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3.5 rounded-sm text-base font-semibold [&::-webkit-details-marker]:hidden">
                    {q}
                    <PlusIcon aria-hidden className="size-5 shrink-0 text-faint transition-transform duration-200 group-open:rotate-45" />
                  </summary>
                  <p className="mt-3 text-base text-dim">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- closing (LAND-17) */}
        <section className="border-t border-line bg-[radial-gradient(ellipse_70%_90%_at_50%_100%,var(--brand-soft)_0%,var(--bg)_85%)] py-16 text-center max-[960px]:py-12">
          <div className={wrap}>
            <h2 data-reveal className={cn(h2, "mx-auto max-w-[720px]")}>Your last stream is a week of clips.</h2>
            <p data-reveal className="mx-auto mt-2.5 mb-6 max-w-[600px] text-base text-dim">
              {earnOnly
                ? "Download it, paste a stream link and see what the AI picks. Free, for Windows, Mac and Linux."
                : "Paste the link and see what the AI picks. Free and open source, on your own AI key."}
            </p>
            <div data-reveal className="flex flex-wrap items-center justify-center gap-2.5">
              {earnOnly ? downloads : <LinkBar onSubmit={submitLink} />}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter earnUrl={earn} signedIn={signedIn} />
    </>
  )
}

// ---------------------------------------------------------------- header (LAND-02, LAND-12, LAND-14)

function Header({ earn, earnOnly, dl, signedIn }: { earn: string | null; earnOnly: boolean; dl: string; signedIn: boolean }) {
  const [line, setLine] = useState(false)
  const [menu, setMenu] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const f = () => setLine(scrollY > 4)
    f()
    addEventListener("scroll", f, { passive: true })
    return () => removeEventListener("scroll", f)
  }, [])

  type Item = { label: ReactNode; href: string; external?: boolean; strong?: boolean }
  const earnLink: Item[] = earn
    ? [{ href: earn, strong: true, label: <>Earn <span className="rounded-full bg-brand px-1.5 py-0.5 align-[2px] text-[10px] font-bold text-brand-ink">NEW</span></> }]
    : []
  const links: Item[] = [
    ...earnLink,
    { label: "How it works", href: "#how" },
    { label: "Features", href: "#features" },
    ...(earnOnly ? [] : [{ label: "Open source", href: "#open" }, { label: "Who it's for", href: "#for" }]),
    { label: "FAQ", href: "#faq" },
    ...(earnOnly ? [{ label: "Download", href: dl, external: true }] : []),
  ]
  const cta = signedIn ? ["Open ClipCrest", "/app"] : earnOnly ? ["Start earning", earn || "/earn"] : ["Sign up", "/signup"]
  const item = (cls: string) => ({ label, href, external, strong }: Item, i: number) => (
    <a key={i} href={href} {...(external && newTab)} onClick={() => setMenu(false)} className={cn(cls, strong && "font-semibold text-foreground")}>
      {label}
    </a>
  )

  return (
    <SiteHeader
      line={line || menu}
      className="h-15 max-w-[1180px] gap-6"
    >
      <nav aria-label="Sections" className="flex flex-1 justify-center gap-1 text-[15px] font-medium max-[960px]:hidden">
        {links.map(item("rounded-lg px-3.5 py-2 whitespace-nowrap text-dim transition-colors hover:bg-muted hover:text-foreground"))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {!signedIn && (
          <a href="/login" className="rounded-lg px-3 py-2 text-[15px] font-medium transition-colors hover:bg-muted max-[560px]:hidden">Sign in</a>
        )}
        <Button asChild variant="primary" className="h-10 rounded-full px-4.5 text-[15px]">
          <a href={cta[1]}>{cta[0]}</a>
        </Button>
        <Button
          ref={toggle} variant="ghost" size="icon" className="min-[961px]:hidden" aria-label="Menu" aria-expanded={menu} aria-controls="site-menu"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <XIcon /> : <MenuIcon />}
        </Button>
      </div>
      <nav
        id="site-menu" aria-label="Menu" hidden={!menu}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return
          setMenu(false)
          toggle.current?.focus()
        }}
        className="absolute inset-x-0 top-full flex flex-col border-b border-line bg-background px-4 pt-2 pb-4 min-[961px]:hidden sm:px-6"
      >
        {[...links, ...(signedIn ? [] : [{ label: "Sign in", href: "/login" }])].map(
          item("rounded-lg px-3 py-3 text-base font-medium text-foreground transition-colors hover:bg-muted"),
        )}
      </nav>
    </SiteHeader>
  )
}

// ---------------------------------------------------------------- small parts

const h2 = "text-[clamp(26px,3vw,36px)] leading-[1.08] font-semibold tracking-[-0.035em] text-balance"

function Kicker({ className, children }: { className?: string; children: ReactNode }) {
  return <p data-reveal className={cn("mb-3 text-[15px] font-semibold text-brand-deep", className)}>{children}</p>
}

function H2({ rest, className, children }: { rest: ReactNode; className?: string; children: ReactNode }) {
  return (
    <h2 data-reveal className={cn(h2, className)}>
      {children} {typeof rest === "string" ? <span className="text-faint">{rest}</span> : rest}
    </h2>
  )
}

function Sub({ className, children }: { className?: string; children: ReactNode }) {
  return <p data-reveal className={cn("mt-2.5 max-w-[600px] text-base text-dim", className)}>{children}</p>
}

function NewPill({ label = "NEW" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-brand-ink">
      <i className="size-1.5 animate-live rounded-full bg-brand-ink" />{label}
    </span>
  )
}

function Announce({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="mb-4.5 inline-flex max-w-full items-center gap-2.5 rounded-full border border-line-2 bg-background py-1.5 pr-2 pl-1.5 text-sm font-medium whitespace-nowrap transition-colors hover:border-faint max-[560px]:gap-2 max-[560px]:pr-3.5 max-[560px]:text-[13px]"
    >
      <NewPill label="New" />
      <span className="max-[560px]:hidden">Earn money clipping: paid campaigns are live</span>
      <span className="min-[561px]:hidden">Paid clipping campaigns are live</span>
      <b className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-deep max-[560px]:hidden">
        See campaigns <ArrowRightIcon aria-hidden className="size-3.5" />
      </b>
    </a>
  )
}

function LinkBar({ onSubmit }: { onSubmit: (e: FormEvent<HTMLFormElement>) => void }) {
  return (
    <div className="flex-[0_1_560px] rounded-full border border-line-2 bg-background p-1.5 transition-colors focus-within:border-brand-deep focus-within:ring-3 focus-within:ring-brand-deep/20 max-[560px]:basis-full max-[560px]:rounded-xl">
      {/* noValidate: the app checks the link, so "youtube.com/watch?v=..." without https:// is not refused here (Q-23) */}
      <form noValidate onSubmit={onSubmit} className="flex items-center gap-1.5 max-[560px]:flex-col max-[560px]:items-stretch">
        <label className="flex min-w-0 flex-1 items-center gap-2.5 pr-1.5 pl-3.5">
          <Link2Icon aria-hidden className="size-5 shrink-0 text-faint" />
          <input
            name="link" type="url" inputMode="url" autoComplete="off" aria-label="Video link" placeholder="Paste a YouTube, Twitch or Kick link"
            className="h-11.5 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-faint"
          />
        </label>
        <Button type="submit" variant="primary" className="h-11.5 rounded-full px-5 text-[15px] max-[560px]:rounded-lg">
          Get clips <ArrowRightIcon />
        </Button>
      </form>
    </div>
  )
}

function Phone({ src, who, what, d, mid }: { src: string; who: string; what: string; d: string; mid?: boolean }) {
  return (
    <figure
      data-reveal style={vars({ "--d": d })}
      className={cn("flex flex-[0_1_165px] flex-col items-center gap-2", mid ? "basis-[190px] max-[560px]:basis-[260px]" : "max-[960px]:basis-[150px] max-[560px]:hidden")}
    >
      <div className="aspect-[9/16] w-full overflow-hidden rounded-[22px] border-6 border-frame bg-frame">
        <video src={`/brand/${src}.mp4`} poster={`/brand/${src}.jpg`} autoPlay muted loop playsInline preload="metadata" className="block size-full object-cover" />
      </div>
      <figcaption className="text-center text-sm text-dim">
        <b className="font-semibold text-foreground">{who}</b>
        <br />
        {what}
      </figcaption>
    </figure>
  )
}

/** How it works, step 3: a clip that plays only while it is on screen (LAND-11). */
function LazyVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        v.preload = "auto"
        v.play().catch(() => {})
      } else v.pause()
    }, { threshold: 0.4 })
    io.observe(v)
    return () => io.disconnect()
  }, [])
  return (
    <video
      ref={ref} src="/brand/demo-bounce.mp4" poster="/brand/demo-bounce.jpg" muted loop playsInline preload="none" aria-label="A clip made by ClipCrest"
      className="block aspect-[9/16] w-full rounded-lg bg-frame object-cover"
    />
  )
}

function Step({ n, title, text, children }: { n: string; title: string; text: string; children: ReactNode }) {
  return (
    <div
      data-reveal
      className="group/step relative grid grid-cols-2 items-center gap-14 py-5 max-[960px]:grid-cols-1 max-[960px]:gap-5 max-[960px]:py-6.5 max-[960px]:pl-14"
    >
      <span className="absolute top-1/2 left-1/2 z-[1] grid size-10 -translate-1/2 place-items-center rounded-full border border-line-2 bg-background text-[13px] font-semibold max-[960px]:top-6.5 max-[960px]:left-5 max-[960px]:translate-y-0">
        {n}
      </span>
      <div className="max-w-[420px] group-odd/step:justify-self-end group-even/step:order-2 max-[960px]:max-w-none max-[960px]:justify-self-start! max-[960px]:order-none!">
        <h3 className="mb-2.5 text-xl font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="text-base text-dim">{text}</p>
      </div>
      <div className="flex group-even/step:justify-end max-[960px]:justify-start!">{children}</div>
    </div>
  )
}

function Mock({ children }: { children: ReactNode }) {
  return <div aria-hidden className="w-full max-w-[440px] rounded-xl border border-line-2 bg-background p-4.5 text-sm">{children}</div>
}

function MockLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2.5 text-xs font-semibold text-faint">{children}</div>
}

function Cell({ id, d, title, text, children }: { id?: string; d?: string; title: string; text: string; children: ReactNode }) {
  return (
    <div id={id} data-reveal style={d ? vars({ "--d": d }) : undefined} className="flex scroll-mt-22 flex-col gap-4 overflow-hidden rounded-xl border border-line bg-background p-5.5">
      <div>
        <h3 className="mb-2 text-lg font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="max-w-[440px] text-[15px] text-dim">{text}</p>
      </div>
      <div className="mt-auto flex min-h-[150px] flex-col justify-center gap-2.5 rounded-lg bg-muted p-4.5">{children}</div>
    </div>
  )
}

function FlowBox({ icon: Icon, title, note, hot }: { icon: typeof ScissorsIcon; title: string; note: string; hot?: boolean }) {
  return (
    <span className={cn("flex flex-[1_1_120px] flex-col gap-1.5 rounded-lg border p-3 text-sm font-semibold", hot ? "border-brand-line bg-brand-soft" : "border-line bg-background")}>
      <Icon aria-hidden className="size-4.5 text-brand-deep" />
      {title}
      <small className="text-xs font-normal text-dim">{note}</small>
    </span>
  )
}
