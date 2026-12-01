import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-9 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
        // The app's top-bar tabs: a soft track with a brand-coloured block that slides to the active tab.
        pill: "relative isolate max-w-full justify-start gap-0.5 overflow-x-auto rounded-[11px] bg-muted [scrollbar-width:none] group-data-horizontal/tabs:h-10",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  const ref = React.useRef<HTMLDivElement>(null)

  // Pill only: keep the sliding block under whichever tab is active (also when tabs resize or scroll).
  React.useLayoutEffect(() => {
    const list = ref.current
    const block = list?.querySelector<HTMLElement>(":scope > [data-slot=tabs-indicator]")
    if (!list || !block) return
    const place = () => {
      const on = list.querySelector<HTMLElement>("[data-slot=tabs-trigger][data-state=active]")
      block.style.opacity = on ? "1" : "0"
      if (on) {
        block.style.width = `${on.offsetWidth}px`
        block.style.transform = `translateX(${on.offsetLeft}px)`
      }
    }
    place()
    const ready = requestAnimationFrame(() => block.setAttribute("data-ready", ""))   // no slide on first paint
    const watch = new MutationObserver(place)
    watch.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-state"] })
    const sizes = new ResizeObserver(place)
    sizes.observe(list)
    list.querySelectorAll("[data-slot=tabs-trigger]").forEach((t) => sizes.observe(t))
    return () => {
      cancelAnimationFrame(ready)
      watch.disconnect()
      sizes.disconnect()
    }
  }, [variant])

  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
      ref={ref}
    >
      {variant === "pill" && (
        <span
          aria-hidden
          data-slot="tabs-indicator"
          className="absolute top-[3px] bottom-[3px] left-0 z-0 rounded-md bg-brand opacity-0 ease-[cubic-bezier(.3,.7,.2,1)] data-ready:transition-[transform,width] data-ready:duration-300"
        />
      )}
      {children}
    </TabsPrimitive.List>
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-0.5 text-sm font-medium whitespace-nowrap text-dim transition-colors group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "data-active:bg-background data-active:text-foreground",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        // pill: text sits above the sliding block; only inactive tabs get a hover colour
        "group-data-[variant=pill]/tabs-list:z-10 group-data-[variant=pill]/tabs-list:h-[34px] group-data-[variant=pill]/tabs-list:flex-none group-data-[variant=pill]/tabs-list:px-3.5 group-data-[variant=pill]/tabs-list:text-[13px] group-data-[variant=pill]/tabs-list:font-semibold",
        "group-data-[variant=pill]/tabs-list:data-[state=inactive]:hover:bg-line group-data-[variant=pill]/tabs-list:data-active:bg-transparent group-data-[variant=pill]/tabs-list:data-active:text-brand-ink group-data-[variant=pill]/tabs-list:data-active:hover:text-brand-ink",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
