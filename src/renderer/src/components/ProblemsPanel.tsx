import type { Diagnostic } from '../lint'

interface Props {
  diagnostics: Diagnostic[]
  onJump: (line: number, col: number) => void
}

const STYLES: Record<Diagnostic['severity'], { dot: string; label: string; chip: string }> = {
  error: {
    dot: 'bg-rose-500',
    label: 'Fix this',
    chip: 'bg-rose-100 text-rose-700'
  },
  warning: {
    dot: 'bg-amber-500',
    label: 'Have a look',
    chip: 'bg-amber-100 text-amber-700'
  },
  info: {
    dot: 'bg-sky-500',
    label: 'Tip',
    chip: 'bg-sky-100 text-sky-700'
  }
}

export default function ProblemsPanel({ diagnostics, onJump }: Props) {
  if (diagnostics.length === 0) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 text-sm text-grass-600">
        <span aria-hidden>✅</span>
        <span className="font-semibold">No problems — this code is ready for Minecraft.</span>
      </div>
    )
  }

  return (
    <ul className="max-h-full divide-y divide-slate-200 overflow-y-auto">
      {diagnostics.map((d, i) => {
        const style = STYLES[d.severity]
        return (
          <li key={`${d.ruleId}-${d.line}-${d.col}-${i}`}>
            <button
              type="button"
              onClick={() => onJump(d.line, d.col)}
              className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
            >
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={`chip ${style.chip}`}>{style.label}</span>
                  <span className="font-mono text-xs text-slate-500">line {d.line}</span>
                </span>
                <span className="mt-1 block text-sm font-medium">{d.message}</span>
                {d.hint && <span className="mt-0.5 block text-xs text-slate-500">{d.hint}</span>}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
