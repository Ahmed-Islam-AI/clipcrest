import { useEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "cn"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

export type PickItem = { value: string; label: string; icon?: ReactNode }

/**
 * A chip that opens a list box (APP-COMP-13, APP-KEY-02): a click toggles it; opening puts focus on the chosen
 * option; ArrowDown and ArrowUp open it and move through the options (wrapping); Esc closes it and gives focus
 * back to the chip; a click outside closes it. `extra` is drawn under the options (an empty text, a button).
 */
export function Picker({ label, value, items, onChange, extra, chip, className }: {
  label: string
  value: string
  items: PickItem[]
  onChange: (v: string) => void
  extra?: ReactNode // closes the list when clicked
  chip?: string // the chip's look
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null)
  const cur = items.find((x) => x.value === value) ?? items[0]
  const options = () => [...(box.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]

  useEffect(() => {
    if (!open) return
    ;(box.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? options()[0])?.focus()
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener("pointerdown", away)
    return () => document.removeEventListener("pointerdown", away)
  }, [open])

  const close = () => {
    setOpen(false)
    btn.current?.focus()
  }

  return (
    <div
      ref={box}
      className={cn("relative", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault()
          e.stopPropagation()
          return close()
        }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
        e.preventDefault()
        if (!open) return setOpen(true)
        const os = options(), i = os.indexOf(document.activeElement as HTMLElement)
        os[(i + (e.key === "ArrowDown" ? 1 : -1) + os.length) % os.length]?.focus()
      }}
    >
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen(!open)}
        className={cn(
          "inline-flex h-[34px] max-w-56 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap text-dim transition-colors outline-none hover:bg-line hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-expanded:bg-brand-soft aria-expanded:text-brand-deep [&_svg]:size-4 [&_svg]:shrink-0",
          chip,
        )}
      >
        {cur?.icon}
        <span className="truncate">{cur?.label}</span>
        <ChevronDownIcon className={cn("size-3.5! transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="listbox" aria-label={label} className="absolute top-[calc(100%+6px)] left-0 z-30 flex max-h-72 min-w-60 flex-col overflow-auto rounded-lg border border-line-2 bg-popover p-1.5 text-popover-foreground">
          {items.map((x) => (
            <button
              key={x.value}
              type="button"
              role="option"
              aria-selected={x.value === cur?.value}
              onClick={() => {
                onChange(x.value)
                close()
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors outline-none hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-selected:font-semibold"
            >
              <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-md bg-brand-soft text-brand-deep [&_svg]:size-3.5" aria-hidden>
                {x.icon}
              </span>
              <span className="min-w-0 flex-1 truncate">{x.label}</span>
              <CheckIcon className={cn("size-4 shrink-0 text-brand-deep", x.value !== cur?.value && "invisible")} aria-hidden />
            </button>
          ))}
          {extra && <div onClick={() => setOpen(false)}>{extra}</div>}
        </div>
      )}
    </div>
  )
}
