// A quick self-check of format.ts, the sums and link rules people's money depends on. Run it from frontend/:
//   node src/pages/earn/format.check.ts
// It prints "format.ts: all good" or stops at the first wrong answer. Not part of the page.
import { calc, inr, inr2, num, parseLink, payFor, safeDecode, short, sliderViews, until } from "./format.ts"

function eq(got: unknown, want: unknown) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`)
}

// Indian grouping and paise
eq(inr(100000), "₹1,00,000")
eq(inr2(240), "₹240")
eq(inr2(240.5), "₹240.50")
eq(num(1234567), "12,34,567")
// views: K, L, Cr
eq([short(0), short(999), short(1000), short(50000), short(100000), short(150000), short(1000000), short(12500000)],
  ["0", "999", "1K", "50K", "1 L", "1.5 L", "10 L", "1.3 Cr"])
// the calculator: the example rate gives ₹1,250 and ₹26,900 at the start (Q-29)
const example = { rate_per_1k: 25, min_views: 1000, max_per_clip: 0 }
eq(sliderViews(56.6), 50000)
eq([sliderViews(0), sliderViews(100)], [1000, 1000000])
eq(calc(50000, 5, example), { one: 1250, month: 26900 })
// a campaign's limits: below the minimum pays nothing, the most per clip caps it
const gta = { rate_per_1k: 20, min_views: 1000, max_per_clip: 500 }
eq([payFor(999, gta), payFor(12000, gta), payFor(100000, gta)], [0, 240, 500])
eq(calc(1000000, 30, gta), { one: 500, month: 64500 })
// countdowns
eq(until(1000 + 3 * 86400 + 3700, 1000), "3d 1h left")
eq(until(1000, 2000), "Ended")
// link rules (the same as the server's)
eq(parseLink(""), null)
eq(parseLink("youtube.com/@x"), { err: "Copy the Share link of your Short." })
eq(parseLink("https://youtube.com/shorts/dQw4w9WgXcQ"), { platform: "youtube", handle: "" })
eq(parseLink("https://music.youtube.com/watch?v=dQw4w9WgXcQ"), { platform: "youtube", handle: "" })
eq(parseLink("https://youtube.com/results?v=dQw4w9WgXcQ"), { err: "Copy the Share link of your Short." })
eq(parseLink("instagram.com/ravi"), { err: "Copy the reel's link, not your profile." })
eq(parseLink("https://www.instagram.com/reel/C1abcDEFgh/"), { platform: "instagram", handle: "" })
eq(parseLink("x.com/a"), { err: "Copy the post's link." })
eq(parseLink("https://fxtwitter.com/RaviClips/status/123"), { platform: "x", handle: "@raviclips" })
eq(parseLink("tiktok.com/@a"), { err: "Paste the full tiktok.com/@you/video/… link." })
eq(parseLink("tiktok.com/a/video/1"), { err: "Paste the full tiktok.com/@you/video/… link." })
eq(parseLink("https://www.tiktok.com/@Ravi.Clips/video/42"), { platform: "tiktok", handle: "@ravi.clips" })
eq(parseLink("example.com/v"), { err: "YouTube, Instagram, X and TikTok links only." })
// a broken address does not stop the page (Q-33)
eq(safeDecode("%E0%A4%A"), "%E0%A4%A")
eq(safeDecode("https%3A%2F%2Fx.com"), "https://x.com")

console.log("format.ts: all good")
