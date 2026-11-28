import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ClockIcon, FolderOpenIcon, TriangleAlertIcon } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, send } from "../../api"
import { toast } from "../../toast"
import { Field, Loaded, Note, Sec } from "./bits"
import { useAction } from "./form"

// Settings, Storage (APP-SET-18..23). Admins only. A new folder is used from the next start, so nothing moves while
// a video is being made.

type Storage = {
  path: string
  drive: string
  free_gb: number
  total_gb: number
  used_gb: number
  min_free_gb: number
  full: boolean
  fixed: boolean
  pending: string
  local: boolean
}

const KEY = ["settings", "storage"]
const gb = (n: number) => `${Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 })} GB`

export function StorageSection() {
  const q = useQuery({ queryKey: KEY, queryFn: () => api<Storage>("/api/storage") })
  return <Loaded q={q}>{(s) => <StorageInfo s={s} />}</Loaded>
}

function StorageInfo({ s }: { s: Storage }) {
  const qc = useQueryClient()
  const [changing, setChanging] = useState(false)
  const act = useAction()
  const usedPct = s.total_gb ? Math.min(100, Math.max(1, (100 * (s.total_gb - s.free_gb)) / s.total_gb)) : 0
  // the section is loaded again after a change, as the old page did, rather than drawn from the change's answer
  const put = async (body: object) => {
    await send("/api/storage", body, "PUT")
    await qc.invalidateQueries({ queryKey: KEY })
  }

  return (
    <Sec
      title="Storage"
      help="Everything ClipCrest keeps is in one folder: your videos, clips, recordings, creators and settings. You can open it, back it up, or move it to a drive with more room."
    >
      {s.full && (
        <Note icon={<TriangleAlertIcon />} tone="bad">
          <b>This drive is almost full, so ClipCrest can't take new videos.</b> {gb(s.free_gb)} free on {s.drive}; it needs at least {gb(s.min_free_gb)}. Free up space, or move the folder to another drive below.
        </Note>
      )}
      {s.pending && (
        <Note icon={<ClockIcon />}>
          <b>The folder changes to {s.pending} the next time ClipCrest starts.</b> Close ClipCrest and start it again.{" "}
          <Button
            size="sm"
            variant="ghost"
            className="h-7"
            disabled={act.busy}
            onClick={() =>
              void act.run(async () => {
                await put({ cancel: true })
                toast("Kept the current folder", "ok")
              })
            }
          >
            Undo
          </Button>
        </Note>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 rounded-md bg-muted px-2.5 py-2 font-mono text-[13px] break-all">{s.path}</code>
        {s.local && (
          <Button onClick={() => void act.run(() => send("/api/storage/open"))}>
            <FolderOpenIcon />Open folder
          </Button>
        )}
      </div>
      <div role="img" aria-label={`${Math.round(usedPct)}% of the drive is used`} className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
        <i className={cn("block h-full rounded-full", s.full ? "bg-bad" : "bg-brand")} style={{ width: `${usedPct}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px] text-dim">
        <span>ClipCrest uses <b className="font-semibold text-foreground">{gb(s.used_gb)}</b></span>
        <span><b className="font-semibold text-foreground">{gb(s.free_gb)}</b> free of {gb(s.total_gb)} on {s.drive}</span>
      </div>

      {s.fixed ? (
        <p className="mt-4 text-[13px] text-dim">This folder is set with CLIPCREST_DATA in the .env file. Change it there, or remove that line to choose it here.</p>
      ) : changing ? (
        <ChangeFolder local={s.local} done={() => setChanging(false)} put={put} />
      ) : (
        <div className="mt-4"><Button onClick={() => setChanging(true)}>Change folder</Button></div>
      )}
    </Sec>
  )
}

function ChangeFolder({ local, done, put }: { local: boolean; done: () => void; put: (body: object) => Promise<unknown> }) {
  const [path, setPath] = useState("")
  const [move, setMove] = useState(true)
  const [picking, setPicking] = useState(false)
  const save = useAction()

  const browse = async () => {
    setPicking(true)
    try {
      const r = await send<{ path: string }>("/api/storage/pick")
      if (r.path) setPath(r.path)
    } catch (e) {
      toast((e as Error).message, "bad")
    } finally {
      setPicking(false)
    }
  }

  return (
    <form
      className="mt-4 flex max-w-[560px] flex-col gap-3.5 rounded-lg border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save.run(async () => {
          await put({ path, move })
          done()
          toast("Saved. Close ClipCrest and start it again to switch to the new folder.", "ok")
        })
      }}
    >
      <Field id="stor_new" label="New folder">
        <div className="flex gap-2">
          <Input id="stor_new" placeholder="For example D:\ClipCrest" spellCheck={false} value={path} onChange={(e) => setPath(e.target.value)} />
          {local && <Button type="button" onClick={() => void browse()} disabled={picking}>Browse</Button>}
        </div>
      </Field>
      <div className="flex items-start gap-2.5">
        <Checkbox id="stor_move" checked={move} onCheckedChange={(v) => setMove(v === true)} className="mt-0.5" />
        <Label htmlFor="stor_move" className="leading-snug font-normal">Move everything that is in the current folder there too</Label>
      </div>
      <p className="text-[13px] text-dim">The change happens the next time ClipCrest starts, so nothing is moved while a video is being made.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={save.busy}>Use this folder</Button>
        <Button type="button" variant="ghost" onClick={done}>Cancel</Button>
      </div>
    </form>
  )
}
