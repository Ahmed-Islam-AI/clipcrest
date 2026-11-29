import { useRef, useState } from "react"
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useQuestion, type Question } from "../confirm"

/** Draws the questions from ask() and askTyped() (APP-SHELL-05, APP-SHELL-06). Mounted once by the shell. */
export function ConfirmHost() {
  const q = useQuestion()
  return (
    <AlertDialog open={!!q} onOpenChange={(open) => !open && q?.answer(null)}>
      {q && <Asking key={q.title + q.text} q={q} />}
    </AlertDialog>
  )
}

function Asking({ q }: { q: Question }) {
  const [typed, setTyped] = useState("")
  const ok = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const allowed = q.mustType === undefined || typed.trim().toLowerCase() === q.mustType.toLowerCase()
  const yes = () => allowed && q.answer(q.mustType === undefined ? "" : typed.trim())

  return (
    <AlertDialogContent
      onOpenAutoFocus={(e) => {
        e.preventDefault()
        ;(field.current ?? ok.current)?.focus() // the action button has focus, or the field for a typed question
      }}
    >
      {/* Enter runs the main action when it is allowed (Q-10: the old dialogs treated Enter as Cancel) */}
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault()
          yes()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{q.title}</AlertDialogTitle>
          <AlertDialogDescription>{q.text}</AlertDialogDescription>
        </AlertDialogHeader>
        {q.mustType !== undefined && (
          <label className="flex flex-col gap-1.5 text-sm">
            <span>Type <b>{q.mustType}</b> to confirm</span>
            <Input ref={field} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
          <Button ref={ok} type="submit" variant={q.danger ? "danger" : "primary"} disabled={!allowed}>{q.okLabel}</Button>
        </AlertDialogFooter>
      </form>
    </AlertDialogContent>
  )
}
