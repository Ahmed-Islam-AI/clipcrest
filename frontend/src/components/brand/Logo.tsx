import { cn } from "cn"

// The logo files live in web/brand and are served by the Python server (and proxied in dev), so they are
// linked by address, never copied into this project.
const FILES = {
  light: "/brand/logo.svg", // dark lettering, for light backgrounds
  dark: "/brand/logo-light.svg", // light lettering, for the dark frame
  mark: "/brand/favicon.svg", // the square mark alone
}

/** The ClipCrest logo. `on` is the background it sits on; `mark` shows only the square mark. */
export function Logo({ on = "light", mark = false, className }: { on?: "light" | "dark"; mark?: boolean; className?: string }) {
  return (
    <img
      src={mark ? FILES.mark : FILES[on]}
      alt="ClipCrest"
      draggable={false}
      className={cn("block w-auto select-none", mark ? "size-8" : "h-8", className)}
    />
  )
}
