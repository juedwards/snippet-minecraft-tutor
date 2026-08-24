import type { Snippet } from '../../../shared/types'

interface Props {
  snippets: Snippet[]
  /** The snippet currently open, highlighted in the list. */
  currentSnippetId: string | null
  onOpenSnippet: (snippet: Snippet) => void
  onDeleteSnippet: (id: string) => void
  onNewSnippet: () => void
}

export default function Sidebar(props: Props) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col gap-3 p-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold">My code</h2>
        <button
          type="button"
          onClick={props.onNewSnippet}
          className="btn-ghost px-2.5 py-1 text-xs"
          title="Start a new program"
        >
          + New
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {props.snippets.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-slate-500">
            Nothing saved yet. Press <span className="font-semibold">Save</span> above the editor to
            keep your code.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {props.snippets.map((s) => {
              const isOpen = s.id === props.currentSnippetId
              return (
                <li key={s.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => props.onOpenSnippet(s)}
                    className={`min-w-0 flex-1 rounded-xl px-3 py-2 text-left ${
                      isOpen ? 'bg-grass-50 ring-1 ring-grass-400' : 'hover:bg-slate-100'
                    }`}
                  >
                    <div className="truncate text-sm font-semibold">{s.title}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(s.updatedAt).toLocaleDateString()}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onDeleteSnippet(s.id)}
                    aria-label={`Delete ${s.title}`}
                    className="rounded-lg px-2 py-1 text-slate-400 opacity-0 transition hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100"
                  >
                    ✕
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}
