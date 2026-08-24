import Editor, { type Monaco } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import { useCallback, useEffect, useRef } from 'react'
import type { Diagnostic } from '../lint'

/** Text size limits, in pixels. */
export const MIN_FONT_SIZE = 11
export const MAX_FONT_SIZE = 32
export const DEFAULT_FONT_SIZE = 15
export const FONT_SIZE_STEP = 1

export function clampFontSize(size: number): number {
  // progress.json is a plain file on disk, so a corrupted or missing value can
  // reach here as NaN — which would otherwise slip through both Math.min and
  // Math.max and leave the editor with no usable font size.
  if (!Number.isFinite(size)) return DEFAULT_FONT_SIZE
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)))
}

interface Props {
  code: string
  onChange: (code: string) => void
  diagnostics: Diagnostic[]
  /** Editor text size in pixels. */
  fontSize: number
  onFontSizeChange: (size: number) => void
  /** Bumped by the parent to request focus, e.g. after inserting a suggestion. */
  focusToken?: number
  /** Hands the editor instance to the parent for cursor moves and inserts. */
  onReady?: (instance: editor.IStandaloneCodeEditor) => void
}

const SEVERITY_TO_MARKER: Record<Diagnostic['severity'], number> = {
  error: 8, // MarkerSeverity.Error
  warning: 4, // MarkerSeverity.Warning
  info: 2 // MarkerSeverity.Info
}

export default function CodeEditor({
  code,
  onChange,
  diagnostics,
  fontSize,
  onFontSizeChange,
  focusToken,
  onReady
}: Props) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<Monaco | null>(null)

  // Monaco keybindings are registered once on mount, so they must reach the
  // *current* size and handler rather than the ones captured at mount time.
  const fontSizeRef = useRef(fontSize)
  const onFontSizeChangeRef = useRef(onFontSizeChange)
  useEffect(() => {
    fontSizeRef.current = fontSize
    onFontSizeChangeRef.current = onFontSizeChange
  }, [fontSize, onFontSizeChange])

  const handleMount = useCallback(
    (instance: editor.IStandaloneCodeEditor, monaco: Monaco) => {
      editorRef.current = instance
      monacoRef.current = monaco

      const step = (delta: number): void =>
        onFontSizeChangeRef.current(clampFontSize(fontSizeRef.current + delta))

      // Cmd/Ctrl with +, - or 0, matching what browsers and editors already do.
      // Monaco's own mouseWheelZoom is deliberately left off: it applies a
      // separate zoom level on top of fontSize, so the two would compound and
      // the toolbar reading would stop matching what's on screen.
      const mod = monaco.KeyMod.CtrlCmd
      instance.addCommand(mod | monaco.KeyCode.Equal, () => step(FONT_SIZE_STEP))
      instance.addCommand(mod | monaco.KeyCode.NumpadAdd, () => step(FONT_SIZE_STEP))
      instance.addCommand(mod | monaco.KeyCode.Minus, () => step(-FONT_SIZE_STEP))
      instance.addCommand(mod | monaco.KeyCode.NumpadSubtract, () => step(-FONT_SIZE_STEP))
      instance.addCommand(mod | monaco.KeyCode.Digit0, () =>
        onFontSizeChangeRef.current(DEFAULT_FONT_SIZE)
      )

      onReady?.(instance)
      instance.focus()
    },
    [onReady]
  )

  // Push our diagnostics into Monaco as squiggles.
  useEffect(() => {
    const monaco = monacoRef.current
    const model = editorRef.current?.getModel()
    if (!monaco || !model) return

    monaco.editor.setModelMarkers(
      model,
      'snippet',
      diagnostics.map((d) => ({
        startLineNumber: d.line,
        startColumn: d.col,
        endLineNumber: d.line,
        endColumn: Math.max(d.endCol, d.col + 1),
        message: d.hint ? `${d.message}\n\n${d.hint}` : d.message,
        severity: SEVERITY_TO_MARKER[d.severity],
        source: 'Snippet'
      }))
    )
  }, [diagnostics, code])

  useEffect(() => {
    if (focusToken) editorRef.current?.focus()
  }, [focusToken])

  return (
    <Editor
      height="100%"
      language="python"
      theme="vs"
      value={code}
      onChange={(value) => onChange(value ?? '')}
      onMount={handleMount}
      options={{
        fontSize,
        // Keep the line spacing proportional so bigger text stays readable.
        lineHeight: Math.round(fontSize * 1.6),
        fontFamily: 'JetBrains Mono, SF Mono, Menlo, Consolas, monospace',
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        renderWhitespace: 'selection',
        tabSize: 4,
        insertSpaces: true,
        automaticLayout: true,
        padding: { top: 16, bottom: 16 },
        smoothScrolling: true,
        cursorBlinking: 'smooth',
        renderLineHighlight: 'all',
        bracketPairColorization: { enabled: true },
        suggest: { showWords: false },
        quickSuggestions: false
      }}
    />
  )
}

interface FontSizeControlProps {
  fontSize: number
  onChange: (size: number) => void
}

/** The A− / A+ pair shown in the editor toolbar. */
export function FontSizeControl({ fontSize, onChange }: FontSizeControlProps) {
  return (
    <div
      className="flex items-center overflow-hidden rounded-xl border border-slate-300"
      role="group"
      aria-label="Text size"
    >
      <button
        type="button"
        onClick={() => onChange(clampFontSize(fontSize - FONT_SIZE_STEP))}
        disabled={fontSize <= MIN_FONT_SIZE}
        aria-label="Make the text smaller"
        title="Smaller text (Cmd/Ctrl and −)"
        className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30"
      >
        A−
      </button>
      <button
        type="button"
        onClick={() => onChange(DEFAULT_FONT_SIZE)}
        aria-label={`Text size ${fontSize} pixels. Click to reset.`}
        title="Reset text size (Cmd/Ctrl and 0)"
        className="min-w-[2.25rem] border-x border-slate-300 px-1 py-1.5 text-xs font-semibold tabular-nums text-slate-500 hover:bg-slate-100"
      >
        {fontSize}
      </button>
      <button
        type="button"
        onClick={() => onChange(clampFontSize(fontSize + FONT_SIZE_STEP))}
        disabled={fontSize >= MAX_FONT_SIZE}
        aria-label="Make the text bigger"
        title="Bigger text (Cmd/Ctrl and +)"
        className="px-2.5 py-1.5 text-sm font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30"
      >
        A+
      </button>
    </div>
  )
}
