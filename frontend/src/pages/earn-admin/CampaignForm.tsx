// The side sheet to create or edit a campaign (EADM-FORM, EADM-COV). Native fields, so the browser's own checks
// (required, min, max, step) run before Save, and every label is tied to its field (Q-84).
import { useId, useState, type FormEvent, type ReactNode } from "react"
import { cn } from "cn"
import { ApiError } from "@/app/api"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { call, errText, field, say, send } from "../admin/lib"
import { budgetMath, fromLocalInput, PLAT, toLocalInput } from "./format"
import type { Campaign } from "./types"

const RULES = [
  "Hook the viewer in the first 2 seconds, with text on screen",
  "Burned-in captions, readable on a phone",
  "Credit the creator and link their channel in the caption",
  "No in-game radio or copyrighted music",
  "No big story spoilers in the hook or thumbnail",
  "No botted or bought views",
].join("\n")

/** What a new campaign starts with (EADM-FORM-04..11). */
const NEW: Partial<Campaign> = {
  title: "", creator_name: "", creator_url: "", tagline: "", category: "Gaming", brief: "", raw_rules: RULES, raw_sources: "",
  platforms: ["youtube", "instagram", "x"], required_tag: "", rate_per_1k: 20, min_views: 1000, max_per_clip: 0, budget: 45000,
  hold_days: 7, status: "draft", starts_at: null, ends_at: null, accent: "#3EE0CF", cover: "",
}

const STATUSES = [["draft", "Draft (hidden)"], ["soon", "Coming soon (shown locked)"], ["live", "Live"], ["paused", "Paused"], ["ended", "Ended"]]

/** Sends a cover image. A file the server or a proxy turns away for its size is explained plainly (EADM-COV-04). */
async function uploadCover(id: string, file: File) {
  const fd = new FormData()
  fd.append("file", file)
  try {
    return await call<Campaign>(`/api/admin/earn/campaigns/${encodeURIComponent(id)}/cover`, { method: "POST", body: fd })
  } catch (e) {
    if (e instanceof ApiError && (e.status === 413 || e.status === 502)) throw new Error("That file is too big. Use an image under 8 MB.")
    throw e
  }
}

/**
 * `c` is the campaign to edit, "new" for a new one, null when closed. `reload` loads the page's data again and
 * returns the campaigns; `setOpen` moves the sheet (to the new campaign after creating it, or closed).
 */
export function CampaignForm({ c, setOpen, reload }: { c: Campaign | "new" | null; setOpen: (c: Campaign | null) => void; reload: () => Promise<Campaign[]> }) {
  return (
    <Sheet open={!!c} onOpenChange={(o) => !o && setOpen(null)}>
      <SheetContent showCloseButton={false} className="gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[780px]">
        {c && <Body key={c === "new" ? "new" : c.id} c={c === "new" ? null : c} setOpen={setOpen} reload={reload} />}
      </SheetContent>
    </Sheet>
  )
}

function Body({ c, setOpen, reload }: { c: Campaign | null; setOpen: (c: Campaign | null) => void; reload: () => Promise<Campaign[]> }) {
  const v = { ...NEW, ...c } as Campaign
  const id = useId(), form = id + "cf"
  const [math, setMath] = useState({ b: v.budget, r: v.rate_per_1k, cap: v.max_per_clip })
  const [cover, setCover] = useState(v.cover)
  const [busy, setBusy] = useState(false)
  const pl = new Set(v.platforms)

  // The budget line follows every keystroke in the form (EADM-FORM-09).
  const onInput = (e: FormEvent<HTMLFormElement>) => {
    const n = (k: string) => +(e.currentTarget.elements.namedItem(k) as HTMLInputElement).value || 0
    setMath({ b: n("budget"), r: n("rate_per_1k"), cap: n("max_per_clip") })
  }

  // Save (EADM-FORM-13..16, EADM-COV-01).
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = e.currentTarget, fd = new FormData(f)
    const file = fd.get("cover_new")
    fd.delete("cover_new")
    const d: Record<string, unknown> = Object.fromEntries(fd.entries())
    d.platforms = fd.getAll("platforms")
    d.starts_at = fromLocalInput(d.starts_at)
    d.ends_at = fromLocalInput(d.ends_at)
    setBusy(true)
    try {
      const saved = c
        ? await send<Campaign>(`/api/admin/earn/campaigns/${encodeURIComponent(c.id)}`, d, "PUT")
        : await send<Campaign>("/api/admin/earn/campaigns", d)
      let coverOk = true
      if (file instanceof File && file.size) {
        try {
          await uploadCover(saved.id, file)
        } catch (err) {
          coverOk = false
          say("Saved, but the cover didn't upload: " + errText(err), "bad", true) // kept on screen (Q-82)
        }
      }
      if (coverOk) say(c ? "Saved." : saved.status === "live" ? "Campaign created and live." : "Campaign created. Press Go live when it's ready.", "ok", true)
      const all = await reload()
      setOpen(c ? null : (all.find((x) => x.id === saved.id) ?? null))
    } catch (err) {
      say(errText(err), "bad", true)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!c || !confirm("Delete this campaign and every clip sent to it? This can't be undone.")) return
    try {
      await call(`/api/admin/earn/campaigns/${encodeURIComponent(c.id)}`, { method: "DELETE" })
      setOpen(null)
      say("Deleted.", "", true)
      await reload()
    } catch (err) {
      say(errText(err), "bad", true)
    }
  }

  // In Edit, a cover goes up as soon as it is picked. Only the picture changes; what was typed stays (Q-83).
  async function pickCover(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!c || !file) return
    try {
      const r = await uploadCover(c.id, file)
      setCover(r.cover)
      say("Cover saved.", "ok", true)
      await reload()
    } catch (err) {
      say(errText(err), "bad", true)
    }
    input.value = ""
  }

  const m = budgetMath(math.b, math.r, math.cap)
  const f = (k: string) => id + k

  return (
    <>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-background px-4 py-3.5 min-[640px]:px-6">
        <SheetTitle className="text-lg">{c ? "Edit campaign" : "New campaign"}</SheetTitle>
        <SheetDescription className="sr-only">{c ? "Change this campaign, then press Save." : "Fill in the campaign, then press Save."}</SheetDescription>
        <div className="flex gap-2">
          {c && <Button variant="danger" onClick={() => void remove()}>Delete</Button>}
          <Button onClick={() => setOpen(null)}>Cancel</Button>
          <Button variant="primary" type="submit" form={form} disabled={busy}>Save</Button>
        </div>
      </div>

      <form id={form} onSubmit={(e) => void save(e)} onInput={onInput} className="px-4 pt-5 pb-10 min-[640px]:px-6">
        <Section first>The campaign</Section>
        <Two>
          <Field id={f("title")} label="Campaign name *"><input id={f("title")} name="title" defaultValue={v.title} placeholder="GTA 6 Launch" required className={field} /></Field>
          <Field id={f("creator")} label="Creator or brand"><input id={f("creator")} name="creator_name" defaultValue={v.creator_name} placeholder="Creator name" className={field} /></Field>
        </Two>
        <Two>
          <Field id={f("curl")} label="Creator's channel link"><input id={f("curl")} name="creator_url" defaultValue={v.creator_url} placeholder="https://youtube.com/@creator" className={field} /></Field>
          <Field id={f("cat")} label="Category"><input id={f("cat")} name="category" defaultValue={v.category} placeholder="Gaming" className={field} /></Field>
        </Two>
        <Field id={f("tag")} label="One-line pitch">
          <input id={f("tag")} name="tagline" defaultValue={v.tagline} maxLength={200} placeholder="Live-clip the GTA 6 launch streams and get paid per view" className={field} />
        </Field>
        <Field id={f("brief")} label="Brief">
          <textarea id={f("brief")} name="brief" rows={5} defaultValue={v.brief} placeholder="What to clip, what kind of moments work, tone, language…" className={area} />
        </Field>
        <Two>
          <Field id={f("rules")} label="Rules (one per line)">
            <textarea id={f("rules")} name="rules" rows={7} defaultValue={v.raw_rules ?? (v.rules || []).join("\n")} className={area} />
          </Field>
          <Field id={f("src")} label="Streams and footage (one link per line)" hint="Only clippers who joined can see these.">
            <textarea id={f("src")} name="sources" rows={7} defaultValue={v.raw_sources ?? (v.sources || []).join("\n")} placeholder={"https://youtube.com/@creator/streams\nhttps://example.com/footage.mp4"} className={area} />
          </Field>
        </Two>

        <Section>Where and how clips are checked</Section>
        <fieldset className="mb-3">
          <legend className="mb-1.5 text-[13px] font-medium text-dim">Platforms that pay</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(PLAT).map(([k, l]) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-2 px-3 py-2 font-medium transition-colors hover:bg-muted has-focus-visible:outline-2 has-focus-visible:outline-ring">
                <input type="checkbox" name="platforms" value={k} defaultChecked={pl.has(k)} className="size-4 accent-brand-deep outline-none" />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
        <Two>
          <Field id={f("rtag")} label="Required in the caption" hint="Checked automatically on YouTube.">
            <input id={f("rtag")} name="required_tag" defaultValue={v.required_tag} placeholder="@creatorhandle" className={field} />
          </Field>
          <Field id={f("hold")} label="Days before views are counted">
            <input id={f("hold")} name="hold_days" type="number" min={0} max={60} defaultValue={v.hold_days} className={field} />
          </Field>
        </Two>

        <Section>Money</Section>
        <Two>
          <Field id={f("budget")} label="Total budget for clippers (₹) *"><input id={f("budget")} name="budget" type="number" min={0} step={1} defaultValue={v.budget} className={field} /></Field>
          <Field id={f("rate")} label="Rate per 1,000 views (₹) *"><input id={f("rate")} name="rate_per_1k" type="number" min={0} step={0.5} defaultValue={v.rate_per_1k} className={field} /></Field>
        </Two>
        <Two>
          <Field id={f("min")} label="Minimum views for a clip to earn"><input id={f("min")} name="min_views" type="number" min={0} defaultValue={v.min_views} className={field} /></Field>
          <Field id={f("cap")} label="Most one clip can earn (₹, 0 = no limit)"><input id={f("cap")} name="max_per_clip" type="number" min={0} defaultValue={v.max_per_clip} className={field} /></Field>
        </Two>
        <p aria-live="polite" className="rounded-lg bg-brand-soft px-3.5 py-3 text-[13px] text-brand-deep">
          {m ? (
            <>
              This budget pays for about <b>{m.views}</b> views. A clip with 50,000 views earns <b>{m.clip}</b>. The campaign closes by itself when the budget is used up.
            </>
          ) : (
            "Set a rate to see what the budget buys."
          )}
        </p>

        <Section>Dates and look</Section>
        <div className="grid gap-x-3 min-[700px]:grid-cols-3">
          <Field id={f("start")} label="Starts"><input id={f("start")} name="starts_at" type="datetime-local" defaultValue={toLocalInput(v.starts_at)} className={field} /></Field>
          <Field id={f("end")} label="Ends"><input id={f("end")} name="ends_at" type="datetime-local" defaultValue={toLocalInput(v.ends_at)} className={field} /></Field>
          <Field id={f("status")} label="Status" hint="Live opens at the start time. Leave Starts empty to open right away.">
            <select id={f("status")} name="status" defaultValue={v.status} className={field}>
              {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        </div>
        <Two>
          <Field id={f("accent")} label="Accent colour (used when there's no cover)">
            <input id={f("accent")} name="accent" type="color" defaultValue={v.accent || "#3EE0CF"} className={cn(field, "cursor-pointer p-1")} />
          </Field>
          {c ? (
            <Field id={f("cover")} label="Cover image (16:9)">
              <input id={f("cover")} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void pickCover(e.currentTarget)} className={file} />
            </Field>
          ) : (
            <Field id={f("cover")} label="Cover image (16:9)" hint="Uploaded when you press Save.">
              <input id={f("cover")} type="file" name="cover_new" accept="image/png,image/jpeg,image/webp" className={file} />
            </Field>
          )}
        </Two>
        {cover && <img src={cover} alt="The campaign's cover" className="block aspect-[16/7] w-full rounded-lg border border-line bg-muted object-cover" />}
      </form>
    </>
  )
}

const area = cn(field, "h-auto min-h-[90px] resize-y py-2.5")
const file = cn(field, "h-auto cursor-pointer py-2 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-muted file:px-2.5 file:py-1 file:text-[13px] file:font-semibold")

function Section({ children, first }: { children: ReactNode; first?: boolean }) {
  return <h3 className={cn("mb-2.5 text-xs font-semibold tracking-[.06em] text-faint uppercase", first ? "mt-0" : "mt-6")}>{children}</h3>
}
function Two({ children }: { children: ReactNode }) {
  return <div className="grid gap-x-3 min-[700px]:grid-cols-2">{children}</div>
}
function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mb-3 min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-dim">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-faint">{hint}</p>}
    </div>
  )
}
