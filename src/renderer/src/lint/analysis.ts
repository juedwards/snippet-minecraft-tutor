import type { Stmt } from './parser'
import type { Token } from './types'

export interface CallSite {
  /** The namespace token in `agent.move(...)`, or null for a bare `pos(...)`. */
  receiver: Token | null
  /** The function-name token. */
  member: Token
  open: Token
  close: Token | null
  argCount: number
  /**
   * True when this is `something.member(...)`. If `receiver` is null while this
   * is true, the call is a method on an expression whose type we don't track
   * (e.g. `player.position().get_value(...)`) and must not be checked.
   */
  isMethod: boolean
}

export interface AttributeRef {
  receiver: Token
  member: Token
  /** True when this attribute is immediately called. */
  isCall: boolean
}

const OPENERS = new Set(['(', '[', '{'])
const CLOSERS = new Set([')', ']', '}'])

function matchParen(tokens: Token[], openIndex: number): number {
  let depth = 0
  for (let i = openIndex; i < tokens.length; i++) {
    const v = tokens[i].value
    if (OPENERS.has(v)) depth++
    else if (CLOSERS.has(v)) {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** Counts arguments between a call's parentheses, splitting on depth-1 commas. */
function countArgs(tokens: Token[], openIndex: number, closeIndex: number): number {
  if (closeIndex <= openIndex + 1) return 0
  let depth = 0
  let count = 1
  for (let i = openIndex; i < closeIndex; i++) {
    const v = tokens[i].value
    if (OPENERS.has(v)) depth++
    else if (CLOSERS.has(v)) depth--
    else if (v === ',' && depth === 1) count++
  }
  return count
}

/** Finds every function call in a token run. */
export function findCalls(tokens: Token[]): CallSite[] {
  const calls: CallSite[] = []
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    if (tok.type !== 'name') continue
    const next = tokens[i + 1]
    if (!next || next.value !== '(') continue

    const dot = tokens[i - 1]
    const isMethod = !!dot && dot.value === '.'
    const receiver = isMethod && tokens[i - 2]?.type === 'name' ? tokens[i - 2] : null

    const closeIndex = matchParen(tokens, i + 1)
    calls.push({
      receiver,
      isMethod,
      member: tok,
      open: next,
      close: closeIndex === -1 ? null : tokens[closeIndex],
      argCount: closeIndex === -1 ? -1 : countArgs(tokens, i + 1, closeIndex)
    })
  }
  return calls
}

/** Finds every `a.b` attribute access. */
export function findAttributes(tokens: Token[]): AttributeRef[] {
  const refs: AttributeRef[] = []
  for (let i = 1; i < tokens.length - 1; i++) {
    if (tokens[i].value !== '.') continue
    const receiver = tokens[i - 1]
    const member = tokens[i + 1]
    if (receiver.type !== 'name' || member.type !== 'name') continue
    refs.push({ receiver, member, isCall: tokens[i + 2]?.value === '(' })
  }
  return refs
}

const ASSIGN_OPS = new Set([
  '=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '//=',
  '**=',
  '&=',
  '|=',
  '^=',
  '>>=',
  '<<='
])

/**
 * Collects every name the program binds: assignment targets, `def` names and
 * parameters, `for` targets, `global` declarations. Scoping is deliberately
 * flat — a name bound anywhere counts as known everywhere. That under-reports
 * scope bugs but never invents one, which is the right trade for a learner.
 */
export function collectDefinedNames(stmts: Stmt[]): Set<string> {
  const defined = new Set<string>()

  for (const stmt of stmts) {
    const t = stmt.ll.tokens
    if (t.length === 0) continue
    const head = t[0]

    if (head.value === 'def' && t[1]?.type === 'name') {
      defined.add(t[1].value)
      const open = t[2]?.value === '(' ? 2 : -1
      if (open !== -1) {
        let depth = 0
        for (let i = open; i < t.length; i++) {
          const v = t[i].value
          if (OPENERS.has(v)) depth++
          else if (CLOSERS.has(v)) {
            depth--
            if (depth === 0) break
          } else if (depth === 1 && t[i].type === 'name') {
            // A parameter is a name right after '(' or ','.
            const prev = t[i - 1]?.value
            if (prev === '(' || prev === ',' || prev === '*' || prev === '**') {
              defined.add(t[i].value)
            }
          }
        }
      }
      continue
    }

    if (head.value === 'global' || head.value === 'nonlocal') {
      for (const tok of t.slice(1)) if (tok.type === 'name') defined.add(tok.value)
      continue
    }

    if (head.value === 'for') {
      for (let i = 1; i < t.length; i++) {
        if (t[i].value === 'in') break
        if (t[i].type === 'name' && t[i - 1]?.value !== '.') defined.add(t[i].value)
      }
      continue
    }

    if (head.value === 'import' || head.value === 'from') {
      for (const tok of t) if (tok.type === 'name') defined.add(tok.value)
      continue
    }

    // `x = ...`, `x: number = ...`, `x, y = ...`, `x += 1`
    let depth = 0
    for (let i = 0; i < t.length; i++) {
      const v = t[i].value
      if (OPENERS.has(v)) depth++
      else if (CLOSERS.has(v)) depth--
      else if (depth === 0 && ASSIGN_OPS.has(v)) {
        for (let j = 0; j < i; j++) {
          if (t[j].type === 'name' && t[j - 1]?.value !== '.' && t[j + 1]?.value !== '(') {
            defined.add(t[j].value)
          }
        }
        break
      }
    }

    // `except E as name` / `with x as name`
    for (let i = 1; i < t.length - 1; i++) {
      if (t[i].value === 'as' && t[i + 1].type === 'name') defined.add(t[i + 1].value)
    }
  }

  return defined
}

/** Levenshtein distance, capped for speed. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > 3) return 99
  const prev = new Array<number>(b.length + 1)
  const cur = new Array<number>(b.length + 1)
  for (let j = 0; j <= b.length; j++) prev[j] = j
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j]
  }
  return prev[b.length]
}

/** Returns the closest candidate within `maxDistance`, or null. */
export function closest(
  word: string,
  candidates: Iterable<string>,
  maxDistance = 2
): string | null {
  let best: string | null = null
  let bestScore = maxDistance + 1
  const lower = word.toLowerCase()
  for (const candidate of candidates) {
    const d = editDistance(lower, candidate.toLowerCase())
    if (d < bestScore) {
      bestScore = d
      best = candidate
    }
  }
  return bestScore <= maxDistance ? best : null
}
