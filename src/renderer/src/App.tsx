import type { editor } from 'monaco-editor'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatMessage, OllamaModel, Progress, Snippet } from '../../shared/types'
import ChatPanel, { type ChatTurn } from './components/ChatPanel'
import CodeEditor, {
  DEFAULT_FONT_SIZE,
  FontSizeControl,
  clampFontSize
} from './components/CodeEditor'
import { byQualityDescending, rateModel } from './components/modelQuality'
import ProblemsPanel from './components/ProblemsPanel'
import SaveDialog from './components/SaveDialog'
import Sidebar, { type SidebarTab } from './components/Sidebar'
import { DEFAULT_CODE, LESSONS, findLesson, type Lesson } from './lessons/lessons'
import { lint, summarize } from './lint'
import { buildSystemPrompt } from './tutor/systemPrompt'

const PREFERRED_MODEL = 'gpt-oss:20b'

export default function App() {
  const [code, setCode] = useState(DEFAULT_CODE)
  const [models, setModels] = useState<OllamaModel[]>([])
  const [model, setModel] = useState<string>(PREFERRED_MODEL)
  const [ollamaError, setOllamaError] = useState<string | null>('Looking for Ollama…')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [snippets, setSnippets] = useState<Snippet[]>([])
  const [progress, setProgress] = useState<Progress>({ lessons: {} })
  const [lessonId, setLessonId] = useState<string | null>(null)
  const [lessonStep, setLessonStep] = useState(0)
  const [copied, setCopied] = useState(false)
  const [focusToken, setFocusToken] = useState(0)
  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE)
  // "My code" is the default tab: a pupil returning to Snippet is far more
  // likely to want yesterday's work than to start a new project.
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('snippets')
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  // The snippet currently open, so re-saving updates it instead of piling up
  // near-identical copies.
  const [currentSnippetId, setCurrentSnippetId] = useState<string | null>(null)
  const [currentSnippetTitle, setCurrentSnippetTitle] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const requestIdRef = useRef<string | null>(null)
  const historyRef = useRef<ChatMessage[]>([])

  const diagnostics = useMemo(() => lint(code), [code])
  const selectedQuality = useMemo(() => {
    const found = models.find((m) => m.name === model)
    return found ? rateModel(found) : null
  }, [models, model])
  const lesson = findLesson(lessonId)
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length

  // Load persisted state and discover Ollama on startup.
  useEffect(() => {
    void (async () => {
      const [status, saved, stored] = await Promise.all([
        window.snippet.ollama.status(),
        window.snippet.progress.get(),
        window.snippet.snippets.list()
      ])

      setSnippets(stored)
      setProgress(saved)
      if (saved.lastCode) setCode(saved.lastCode)
      if (saved.editorFontSize) setFontSize(clampFontSize(saved.editorFontSize))

      if (!status.reachable) {
        setOllamaError("I can't find Ollama on this computer. Start it, then press Retry.")
        return
      }
      const ranked = [...status.models].sort(byQualityDescending)
      setModels(ranked)
      setOllamaError(ranked.length === 0 ? 'Ollama has no models downloaded yet.' : null)

      const names = ranked.map((m) => m.name)
      const preferred =
        (saved.lastModel && names.includes(saved.lastModel) ? saved.lastModel : null) ??
        (names.includes(PREFERRED_MODEL) ? PREFERRED_MODEL : names[0])
      if (preferred) setModel(preferred)
    })()
  }, [])

  // Persist code and theme, debounced so we aren't writing on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      void window.snippet.progress.set({ lastCode: code })
    }, 800)
    return () => clearTimeout(timer)
  }, [code])

  const retryOllama = useCallback(async () => {
    setOllamaError('Looking for Ollama…')
    const status = await window.snippet.ollama.status()
    if (!status.reachable) {
      setOllamaError("Still can't find Ollama. Is it running?")
      return
    }
    const ranked = [...status.models].sort(byQualityDescending)
    setModels(ranked)
    setOllamaError(ranked.length === 0 ? 'Ollama has no models downloaded yet.' : null)
    const names = ranked.map((m) => m.name)
    if (!names.includes(model) && names[0]) setModel(names[0])
  }, [model])

  // Stream handler: appends chunks to the in-flight assistant turn.
  useEffect(() => {
    return window.snippet.ollama.onEvent((event) => {
      if (event.requestId !== requestIdRef.current) return

      setTurns((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (!last || last.role !== 'assistant') return prev

        if (event.type === 'content') {
          next[next.length - 1] = { ...last, content: last.content + event.text, thinking: false }
        } else if (event.type === 'thinking') {
          next[next.length - 1] = { ...last, thinking: true }
        } else if (event.type === 'error') {
          next[next.length - 1] = {
            ...last,
            streaming: false,
            error: { message: event.message, hint: event.hint }
          }
        } else if (event.type === 'done') {
          next[next.length - 1] = { ...last, streaming: false, thinking: false }
          if (last.content) historyRef.current.push({ role: 'assistant', content: last.content })
        }
        return next
      })

      if (event.type === 'done' || event.type === 'error') {
        setBusy(false)
        requestIdRef.current = null
      }
    })
  }, [])

  const send = useCallback(() => {
    const text = input.trim()
    if (!text || busy) return

    const requestId = crypto.randomUUID()
    requestIdRef.current = requestId
    historyRef.current.push({ role: 'user', content: text })

    setTurns((prev) => [
      ...prev,
      { id: `${requestId}-u`, role: 'user', content: text },
      { id: `${requestId}-a`, role: 'assistant', content: '', streaming: true }
    ])
    setInput('')
    setBusy(true)

    const system = buildSystemPrompt({ code, diagnostics, lesson, lessonStep })
    void window.snippet.ollama.chat({
      requestId,
      model,
      // Keep the last 20 turns so long sessions don't blow the context window.
      messages: [{ role: 'system', content: system }, ...historyRef.current.slice(-20)]
    })
  }, [input, busy, code, diagnostics, lesson, lessonStep, model])

  const stop = useCallback(() => {
    if (requestIdRef.current) void window.snippet.ollama.abort(requestIdRef.current)
  }, [])

  const insertCode = useCallback((snippet: string) => {
    const ed = editorRef.current
    if (!ed) {
      setCode((prev) => `${prev.replace(/\s*$/, '')}\n\n${snippet}\n`)
    } else {
      const selection = ed.getSelection()
      if (selection) {
        ed.executeEdits('snippet-insert', [
          { range: selection, text: snippet, forceMoveMarkers: true }
        ])
        setCode(ed.getValue())
      }
    }
    setFocusToken((n) => n + 1)
  }, [])

  const copyForMakeCode = useCallback(async () => {
    await window.snippet.copyToClipboard(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [code])

  const confirmSave = useCallback(
    async (title: string) => {
      const saved = await window.snippet.snippets.save(title, code, currentSnippetId ?? undefined)
      setCurrentSnippetId(saved.id)
      setCurrentSnippetTitle(saved.title)
      setSnippets(await window.snippet.snippets.list())
      setSaveDialogOpen(false)
      setSidebarTab('snippets')
      setJustSaved(true)
      setTimeout(() => setJustSaved(false), 2000)
    },
    [code, currentSnippetId]
  )

  const pickLesson = useCallback(
    (chosen: Lesson) => {
      setLessonId(chosen.id)
      setSidebarTab('lessons')
      setCurrentSnippetId(null)
      setCurrentSnippetTitle(null)
      const resume = progress.lessons[chosen.id] ?? -1
      setLessonStep(Math.min(resume + 1, chosen.steps.length - 1))
      if (code.trim() === DEFAULT_CODE.trim() || code.trim() === '') setCode(chosen.starterCode)
    },
    [code, progress]
  )

  // Mark a step complete as soon as its heuristic passes.
  useEffect(() => {
    if (!lesson) return
    const step = lesson.steps[lessonStep]
    if (!step?.check(code)) return
    const best = progress.lessons[lesson.id] ?? -1
    if (lessonStep <= best) return
    const lessons = { ...progress.lessons, [lesson.id]: lessonStep }
    setProgress((p) => ({ ...p, lessons }))
    void window.snippet.progress.set({ lessons })
  }, [code, lesson, lessonStep, progress])

  const changeFontSize = useCallback((size: number) => {
    const next = clampFontSize(size)
    setFontSize(next)
    void window.snippet.progress.set({ editorFontSize: next })
  }, [])

  const jumpTo = useCallback((line: number, col: number) => {
    const ed = editorRef.current
    if (!ed) return
    ed.revealLineInCenter(line)
    ed.setPosition({ lineNumber: line, column: col })
    ed.focus()
  }, [])

  const chatDisabled = ollamaError !== null

  return (
    <div className="flex h-full flex-col bg-slate-100">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-extrabold tracking-tight">Snippet</span>
        </div>

        <div className="flex-1" />

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          Model
          <select
            value={model}
            onChange={(e) => {
              setModel(e.target.value)
              void window.snippet.progress.set({ lastModel: e.target.value })
            }}
            disabled={models.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-grass-500 disabled:opacity-50"
          >
            {models.length === 0 && <option>{model}</option>}
            {models.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name} — {rateModel(m).label}
              </option>
            ))}
          </select>
        </label>

        {selectedQuality && (
          <span
            className={`chip ${selectedQuality.chip} cursor-help`}
            title={selectedQuality.detail}
          >
            {selectedQuality.label}
          </span>
        )}
      </header>

      {ollamaError && (
        <div className="flex items-center gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm">
          <span aria-hidden>⚠️</span>
          <span className="flex-1 font-medium text-amber-800">{ollamaError}</span>
          <button
            type="button"
            onClick={() => void retryOllama()}
            className="btn-ghost px-3 py-1 text-xs"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <Sidebar
          tab={sidebarTab}
          onTabChange={setSidebarTab}
          activeLessonId={lessonId}
          lessonStep={lessonStep}
          progress={progress}
          snippets={snippets}
          onPickLesson={pickLesson}
          onPickStep={setLessonStep}
          onCloseLesson={() => setLessonId(null)}
          onOpenSnippet={(s) => {
            setCode(s.code)
            setCurrentSnippetId(s.id)
            setCurrentSnippetTitle(s.title)
          }}
          onDeleteSnippet={async (id) => {
            await window.snippet.snippets.remove(id)
            if (id === currentSnippetId) {
              setCurrentSnippetId(null)
              setCurrentSnippetTitle(null)
            }
            setSnippets(await window.snippet.snippets.list())
          }}
        />

        <main className="flex min-w-0 flex-1 flex-col gap-3 py-3 pr-3">
          <section className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-3 py-2">
              <h2 className="text-sm font-bold">Your Python code</h2>
              <span
                className={`chip ${
                  errorCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-grass-100 text-grass-700'
                }`}
              >
                {summarize(diagnostics)}
              </span>
              <div className="flex-1" />
              <FontSizeControl fontSize={fontSize} onChange={changeFontSize} />
              <button
                type="button"
                onClick={() => setSaveDialogOpen(true)}
                className="btn-ghost px-3 py-1.5 text-xs"
              >
                {justSaved ? '✓ Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => void copyForMakeCode()}
                className="btn-primary px-4 py-1.5 text-xs"
              >
                {copied ? '✓ Copied!' : 'Copy for MakeCode'}
              </button>
            </div>

            <div className="min-h-0 flex-1">
              <CodeEditor
                code={code}
                onChange={setCode}
                diagnostics={diagnostics}
                fontSize={fontSize}
                onFontSizeChange={changeFontSize}
                focusToken={focusToken}
                onReady={(ed) => (editorRef.current = ed)}
              />
            </div>
          </section>

          <section className="panel max-h-56 shrink-0 overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-2 text-sm font-bold">
              What the checker says
            </div>
            <div className="max-h-44 overflow-y-auto">
              <ProblemsPanel diagnostics={diagnostics} onJump={jumpTo} />
            </div>
          </section>
        </main>

        <section className="panel my-3 mr-3 flex w-[400px] shrink-0 flex-col overflow-hidden">
          <div className="shrink-0 border-b border-slate-200 px-4 py-2">
            <h2 className="text-sm font-bold">Tutor{lesson ? ` · ${lesson.title}` : ''}</h2>
            {lesson && (
              <p className="mt-0.5 text-xs text-slate-500">
                Step {lessonStep + 1} of {lesson.steps.length}: {lesson.steps[lessonStep]?.goal}
              </p>
            )}
          </div>
          <div className="min-h-0 flex-1">
            <ChatPanel
              turns={turns}
              busy={busy}
              input={input}
              onInputChange={setInput}
              onSend={send}
              onStop={stop}
              onInsertCode={insertCode}
              onReplaceCode={(c) => setCode(c)}
              disabled={chatDisabled}
              disabledReason={chatDisabled ? 'The tutor needs Ollama running to talk.' : undefined}
            />
          </div>
        </section>
      </div>

      <SaveDialog
        open={saveDialogOpen}
        initialName={currentSnippetTitle ?? lesson?.title ?? 'My code'}
        isUpdate={currentSnippetId !== null}
        onSave={(title) => void confirmSave(title)}
        onCancel={() => setSaveDialogOpen(false)}
      />
    </div>
  )
}

// Keep the lesson list importable for tests without pulling in the whole app.
export { LESSONS }
