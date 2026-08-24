import Editor, { type Monaco } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import { useCallback, useEffect, useRef } from 'react'
import type { Diagnostic } from '../lint'

interface Props {
  code: string
  onChange: (code: string) => void
  diagnostics: Diagnostic[]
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

export default function CodeEditor({ code, onChange, diagnostics, focusToken, onReady }: Props) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<Monaco | null>(null)

  const handleMount = useCallback(
    (instance: editor.IStandaloneCodeEditor, monaco: Monaco) => {
      editorRef.current = instance
      monacoRef.current = monaco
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
        fontSize: 15,
        lineHeight: 24,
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
