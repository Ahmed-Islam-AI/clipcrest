import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Toasts sit on the dark frame colour, like the current app. The page is light only, so no theme switching.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-brand" />,
        info: <InfoIcon className="size-4 text-brand-hi" />,
        warning: <TriangleAlertIcon className="size-4 text-brand-hi" />,
        error: <OctagonXIcon className="size-4 text-live" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--frame)",
          "--normal-text": "var(--frame-text)",
          "--normal-border": "var(--frame-2)",
          "--border-radius": "var(--r)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast surface-frame font-sans",
          description: "text-frame-dim!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
