import { LESSONS, type Lesson } from '../lessons/lessons'
import type { Progress, Snippet } from '../../../shared/types'

export type SidebarTab = 'lessons' | 'snippets'

interface Props {
  /** Controlled by the parent so saving can switch to "My code". */
  tab: SidebarTab
  onTabChange: (tab: SidebarTab) => void
  activeLessonId: string | null
  lessonStep: number
  progress: Progress
  snippets: Snippet[]
  onPickLesson: (lesson: Lesson) => void
  onPickStep: (index: number) => void
  onCloseLesson: () => void
  onOpenSnippet: (snippet: Snippet) => void
  onDeleteSnippet: (id: string) => void
}

const DIFFICULTY_CHIP: Record<Lesson['difficulty'], string> = {
  'First steps': 'bg-grass-100 text-grass-700',
  'Getting going': 'bg-sky-100 text-sky-700',
  Trickier: 'bg-violet-100 text-violet-700'
}

export default function Sidebar(props: Props) {
  const { tab, onTabChange } = props
  const activeLesson = LESSONS.find((l) => l.id === props.activeLessonId) ?? null

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col gap-3 p-3">
      <div className="flex gap-1 rounded-xl bg-slate-200 p-1">
        {(['lessons', 'snippets'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onTabChange(key)}
            className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold capitalize transition ${
              tab === key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {key === 'lessons' ? 'Projects' : 'My code'}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'lessons' ? (
          activeLesson ? (
            <LessonSteps
              lesson={activeLesson}
              step={props.lessonStep}
              onPickStep={props.onPickStep}
              onClose={props.onCloseLesson}
            />
          ) : (
            <ul className="space-y-2">
              {LESSONS.map((lesson) => {
                const done = props.progress.lessons[lesson.id] ?? -1
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => props.onPickLesson(lesson)}
                      className="panel w-full p-3 text-left transition hover:border-grass-400 hover:shadow-md"
                    >
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold leading-tight">{lesson.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className={`chip ${DIFFICULTY_CHIP[lesson.difficulty]}`}>
                              {lesson.difficulty}
                            </span>
                            {done >= 0 && (
                              <span className="chip bg-slate-200 text-slate-600">
                                {done + 1}/{lesson.steps.length}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-xs leading-snug text-slate-500">
                            {lesson.blurb}
                          </p>
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )
        ) : (
          <SnippetList
            snippets={props.snippets}
            onOpen={props.onOpenSnippet}
            onDelete={props.onDeleteSnippet}
          />
        )}
      </div>
    </aside>
  )
}

function LessonSteps({
  lesson,
  step,
  onPickStep,
  onClose
}: {
  lesson: Lesson
  step: number
  onPickStep: (i: number) => void
  onClose: () => void
}) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={onClose}
        className="text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        ← All projects
      </button>

      <div className="panel p-3">
        <h2 className="font-bold leading-tight">{lesson.title}</h2>
        <p className="mt-2 text-xs leading-snug text-slate-500">{lesson.blurb}</p>
      </div>

      <ol className="space-y-1.5">
        {lesson.steps.map((s, i) => {
          const state = i < step ? 'done' : i === step ? 'current' : 'todo'
          return (
            <li key={s.goal}>
              <button
                type="button"
                onClick={() => onPickStep(i)}
                className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-sm transition ${
                  state === 'current'
                    ? 'border-grass-400 bg-grass-50 font-semibold'
                    : 'border-transparent hover:bg-slate-100'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    state === 'done'
                      ? 'bg-grass-500 text-white'
                      : state === 'current'
                        ? 'bg-grass-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                  }`}
                  aria-hidden
                >
                  {state === 'done' ? '✓' : i + 1}
                </span>
                <span className="leading-snug">{s.goal}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function SnippetList({
  snippets,
  onOpen,
  onDelete
}: {
  snippets: Snippet[]
  onOpen: (s: Snippet) => void
  onDelete: (id: string) => void
}) {
  if (snippets.length === 0) {
    return (
      <p className="px-2 py-6 text-center text-sm text-slate-500">
        Nothing saved yet. Press <span className="font-semibold">Save</span> above the editor to
        keep your code.
      </p>
    )
  }

  return (
    <ul className="space-y-1.5">
      {snippets.map((s) => (
        <li key={s.id} className="group flex items-center gap-1">
          <button
            type="button"
            onClick={() => onOpen(s)}
            className="min-w-0 flex-1 rounded-xl px-3 py-2 text-left hover:bg-slate-100"
          >
            <div className="truncate text-sm font-semibold">{s.title}</div>
            <div className="text-xs text-slate-500">
              {new Date(s.updatedAt).toLocaleDateString()}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onDelete(s.id)}
            aria-label={`Delete ${s.title}`}
            className="rounded-lg px-2 py-1 text-slate-400 opacity-0 transition hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100"
          >
            ✕
          </button>
        </li>
      ))}
    </ul>
  )
}
