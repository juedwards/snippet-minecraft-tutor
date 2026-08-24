import { useEffect, useRef } from 'react'
import slimeIcon from '../assets/slime.png'
import { segmentReply } from '../tutor/extractCode'

export interface ChatTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** True while this turn is still streaming in. */
  streaming?: boolean
  /** True when the model is reasoning but hasn't produced visible text yet. */
  thinking?: boolean
  error?: { message: string; hint?: string }
}

interface Props {
  turns: ChatTurn[]
  busy: boolean
  input: string
  onInputChange: (value: string) => void
  onSend: () => void
  onStop: () => void
  onInsertCode: (code: string) => void
  onReplaceCode: (code: string) => void
  disabled: boolean
  disabledReason?: string
}

const STARTERS = [
  'How do I make the Agent move?',
  'I want to build a tower',
  "What's wrong with my code?",
  'Explain what a loop is'
]

export default function ChatPanel(props: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [props.turns])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!props.busy && props.input.trim()) props.onSend()
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {props.turns.length === 0 && (
          <div className="space-y-4 py-6 text-center">
            <img src={slimeIcon} alt="" className="mx-auto h-16 w-16" />
            <div>
              <h2 className="text-lg font-bold">Hi! I&apos;m Snippet.</h2>
              <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">
                Tell me what you want to build in Minecraft and I&apos;ll help you work it out — one
                step at a time.
              </p>
            </div>
            <div className="flex flex-col gap-2 px-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={props.disabled}
                  onClick={() => {
                    props.onInputChange(s)
                    inputRef.current?.focus()
                  }}
                  className="btn-ghost justify-start text-left disabled:opacity-40"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {props.turns.map((turn) => (
          <Turn
            key={turn.id}
            turn={turn}
            onInsertCode={props.onInsertCode}
            onReplaceCode={props.onReplaceCode}
          />
        ))}
      </div>

      <div className="border-t border-slate-200 p-3">
        {props.disabled && props.disabledReason && (
          <p className="mb-2 text-center text-xs text-slate-500">{props.disabledReason}</p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={props.input}
            onChange={(e) => props.onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={props.disabled}
            rows={2}
            placeholder="Ask me anything…"
            className="max-h-40 min-h-[52px] flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:border-grass-500 focus:ring-2 focus:ring-grass-500/30 disabled:opacity-50"
          />
          {props.busy ? (
            <button type="button" onClick={props.onStop} className="btn-ghost h-[52px]">
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={props.onSend}
              disabled={props.disabled || !props.input.trim()}
              className="btn-primary h-[52px] px-5"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Turn({
  turn,
  onInsertCode,
  onReplaceCode
}: {
  turn: ChatTurn
  onInsertCode: (code: string) => void
  onReplaceCode: (code: string) => void
}) {
  if (turn.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-grass-500 px-3.5 py-2.5 text-sm text-white">
          {turn.content}
        </div>
      </div>
    )
  }

  if (turn.error) {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm">
        <p className="font-semibold text-rose-700">{turn.error.message}</p>
        {turn.error.hint && <p className="mt-1 text-rose-600/90">{turn.error.hint}</p>}
      </div>
    )
  }

  // The model may be reasoning before it emits anything visible. Show a
  // heartbeat rather than the raw chain of thought — that isn't for the child.
  if (turn.content.length === 0 && turn.streaming) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <span className="flex gap-1">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
        {turn.thinking ? 'Thinking it through…' : 'Typing…'}
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      {segmentReply(turn.content).map((segment, i) =>
        segment.type === 'text' ? (
          <p key={i} className="whitespace-pre-wrap text-sm leading-relaxed">
            {segment.text}
          </p>
        ) : (
          <CodeSuggestion
            key={i}
            code={segment.code}
            onInsert={() => onInsertCode(segment.code)}
            onReplace={() => onReplaceCode(segment.code)}
          />
        )
      )}
      {turn.streaming && <span className="inline-block h-4 w-2 animate-pulse bg-slate-400" />}
    </div>
  )
}

function CodeSuggestion({
  code,
  onInsert,
  onReplace
}: {
  code: string
  onInsert: () => void
  onReplace: () => void
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-300">
      {/*
        The UI font is Arial, but this block stays monospace on purpose. Python
        gives indentation meaning, and a proportional font makes nested blocks
        look misaligned — exactly the thing a child is trying to learn to read.
      */}
      <pre className="overflow-x-auto bg-slate-900 px-3 py-2.5 font-mono text-[13px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
      <div className="flex gap-2 border-t border-slate-300 bg-slate-50 px-2 py-1.5">
        <button
          type="button"
          onClick={onInsert}
          className="btn px-2.5 py-1 text-xs text-grass-700 hover:bg-grass-100"
        >
          ↓ Add to my code
        </button>
        <button
          type="button"
          onClick={onReplace}
          className="btn px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200"
        >
          Replace everything
        </button>
      </div>
    </div>
  )
}
