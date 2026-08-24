import { useEffect, useRef, useState } from 'react'

interface Props {
  open: boolean
  /** Pre-filled name. */
  initialName: string
  /** True when this will overwrite an already-saved program. */
  isUpdate: boolean
  onSave: (name: string) => void
  onCancel: () => void
}

/**
 * Asks for a name before saving.
 *
 * This exists because Electron does not implement `window.prompt` — calling it
 * returns nothing and the save silently did nothing at all. An in-app dialog is
 * the better answer anyway: it matches the rest of the UI and can be read by a
 * child rather than appearing as a bare OS prompt.
 */
export default function SaveDialog({ open, initialName, isUpdate, onSave, onCancel }: Props) {
  const [name, setName] = useState(initialName)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setName(initialName)
    // Select the suggested name so typing replaces it outright.
    const timer = setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 0)
    return () => clearTimeout(timer)
  }, [open, initialName])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  const trimmed = name.trim()

  const submit = (): void => {
    if (trimmed) onSave(trimmed)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-dialog-title"
        className="w-full max-w-sm rounded-2xl border border-slate-300 bg-white p-5 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id="save-dialog-title" className="text-base font-bold">
          {isUpdate ? 'Save your changes' : 'Name your code'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          It will appear under <span className="font-semibold">My code</span> so you can open it
          again later.
        </p>

        <input
          ref={inputRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
          maxLength={60}
          placeholder="My tower"
          className="mt-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none
                     placeholder:text-slate-400 focus:border-grass-500 focus:ring-2 focus:ring-grass-500/30"
        />

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!trimmed}
            className="btn-primary px-5 py-2 text-sm"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
