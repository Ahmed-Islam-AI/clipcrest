import { RouterProvider } from "react-router"
import { router } from "@/app/router"
import { mount } from "@/lib/mount"

// The signed-in app (web/dist/index.html, served at /app and every /app/... address). Everything lives in src/app.
mount(<RouterProvider router={router} />)
