import { useState } from "react"
import { toast } from "../../toast"

/** Runs a button's action: busy while it runs; a failure becomes a red toast with "Report" (APP-ERR-10), as before. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast((e as Error).message, "bad")
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

/** Same look as <Input>, for a native <select> (a native one keeps the old page's keyboard and test behaviour). */
export const selectClass =
  "h-10 w-full min-w-0 cursor-pointer rounded-md border border-input bg-background px-3 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
