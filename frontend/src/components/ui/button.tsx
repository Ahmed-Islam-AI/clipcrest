import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Hover changes colour only: no movement, no size change, no shadow.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "border-brand bg-brand text-brand-ink hover:border-brand-hi hover:bg-brand-hi active:border-brand-press active:bg-brand-press",
        secondary:
          "border-line-2 bg-background text-foreground hover:border-faint/50 hover:bg-muted aria-expanded:bg-muted",
        ghost:
          "text-dim hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        danger: "bg-bad-soft text-bad hover:bg-bad/15",
        link: "h-auto! border-0 px-0! text-brand-deep underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9.5 gap-2 px-3.5",
        sm: "h-8 gap-1.5 px-2.75 text-[13px]",
        lg: "h-11 gap-2 px-5 text-[15px]",
        icon: "size-9.5",
        "icon-sm": "size-8 rounded-md",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "secondary",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
