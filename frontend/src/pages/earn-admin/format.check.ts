// A quick self-check of format.ts. Run it from frontend/:
//   node src/pages/earn-admin/format.check.ts
// It prints "earn-admin format.ts: all good" or stops at the first wrong answer. Not part of the page.
import { ago, budgetMath, fromLocalInput, inr, num, safeUrl, toLocalInput, waLink } from "./format.ts"

function eq(got: unknown, want: unknown) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`)
}

eq(inr(100000), "₹1,00,000")
eq(inr(240.5), "₹240.50")
eq(inr(20), "₹20")
eq(num(2250000), "22,50,000")
// the default campaign: ₹45,000 at ₹20 per 1,000 views (SCN-78)
eq(budgetMath(45000, 20, 0), { views: "22,50,000", clip: "₹1,000" })
eq(budgetMath(45000, 20, 500), { views: "22,50,000", clip: "₹500" })
eq(budgetMath(45000, 0, 0), null)
eq([ago(1000, 1030), ago(1000, 1000 + 7200), ago(1000, 1000 + 3 * 86400)], ["1m ago", "2h ago", "3d ago"])
// a date survives the trip through the datetime-local input (to the minute)
const t = 1795000020
eq(fromLocalInput(toLocalInput(t)), t - (t % 60))
eq([toLocalInput(null), fromLocalInput("")], ["", null])
eq([safeUrl("javascript:alert(1)"), safeUrl("https://x.com/a")], ["#", "https://x.com/a"])
eq(waLink("+91 98765 43210"), "https://wa.me/919876543210")
console.log("earn-admin format.ts: all good")
