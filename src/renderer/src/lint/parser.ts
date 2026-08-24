import { COMPOUND_KEYWORDS, tokenize, type TokenizeResult } from './tokenizer'
import type { Diagnostic, Token } from './types'

export interface LogicalLine {
  tokens: Token[]
  /** 1-based physical line the statement starts on. */
  line: number
  /** Indent measured in columns, tabs expanded to 4. */
  indent: number
  rawIndent: string
  usesTab: boolean
}

export interface Stmt {
  ll: LogicalLine
  /** The compound keyword that opens a suite, e.g. 'if' / 'def', else null. */
  keyword: string | null
  /** Statements in this statement's indented (or inline) suite. */
  body: Stmt[]
  /** True when the suite was written on the same line, e.g. `if x: y = 1`. */
  inlineBody: boolean
  /** Position of the suite-opening ':' within `tokens`, or -1. */
  colonIndex: number
}

export interface ParseResult {
  stmts: Stmt[]
  /** Flattened statement list, in source order. */
  all: Stmt[]
  diagnostics: Diagnostic[]
  tokens: Token[]
  lines: string[]
}

const TAB_WIDTH = 4

function indentOf(text: string): { width: number; raw: string; usesTab: boolean } {
  const m = /^[ \t]*/.exec(text)
  const raw = m ? m[0] : ''
  let width = 0
  for (const ch of raw) width += ch === '\t' ? TAB_WIDTH - (width % TAB_WIDTH) : 1
  return { width, raw, usesTab: raw.includes('\t') }
}

/** Groups the token stream into logical lines, honouring brackets and backslashes. */
function toLogicalLines(t: TokenizeResult): LogicalLine[] {
  const byLine = new Map<number, Token[]>()
  for (const tok of t.tokens) {
    if (tok.type === 'comment') continue
    const arr = byLine.get(tok.line)
    if (arr) arr.push(tok)
    else byLine.set(tok.line, [tok])
  }

  const out: LogicalLine[] = []
  let current: LogicalLine | null = null

  for (let li = 0; li < t.lines.length; li++) {
    const toks = byLine.get(li + 1)
    const isContinuation = t.depthAtLineStart[li] > 0 || t.continuedFromPrev[li]

    if (isContinuation && current) {
      if (toks) current.tokens.push(...toks)
      continue
    }
    if (!toks || toks.length === 0) continue

    const { width, raw, usesTab } = indentOf(t.lines[li])
    current = { tokens: [...toks], line: li + 1, indent: width, rawIndent: raw, usesTab }
    out.push(current)
  }

  return out
}

/** Finds the ':' that opens a suite, at bracket depth 0. Returns -1 when absent. */
function findSuiteColon(tokens: Token[]): number {
  let depth = 0
  for (let i = 0; i < tokens.length; i++) {
    const v = tokens[i].value
    if (v === '(' || v === '[' || v === '{') depth++
    else if (v === ')' || v === ']' || v === '}') depth--
    else if (v === ':' && depth === 0) return i
    else if (v === 'lambda' && depth === 0) {
      // Skip a lambda's parameter colon so it isn't mistaken for a suite.
      while (i < tokens.length && tokens[i].value !== ':') i++
    }
  }
  return -1
}

/** Splits a run of tokens on depth-0 ';' into separate simple statements. */
function splitSemicolons(tokens: Token[]): Token[][] {
  const parts: Token[][] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < tokens.length; i++) {
    const v = tokens[i].value
    if (v === '(' || v === '[' || v === '{') depth++
    else if (v === ')' || v === ']' || v === '}') depth--
    else if (v === ';' && depth === 0) {
      if (i > start) parts.push(tokens.slice(start, i))
      start = i + 1
    }
  }
  if (start < tokens.length) parts.push(tokens.slice(start))
  return parts.length ? parts : [tokens]
}

function makeStmt(ll: LogicalLine): Stmt {
  const first = ll.tokens[0]
  const keyword =
    first && first.type === 'keyword' && COMPOUND_KEYWORDS.has(first.value)
      ? first.value
      : first && first.type === 'name' && (first.value === 'match' || first.value === 'case')
        ? null // `match`/`case` are soft keywords; MakeCode doesn't support them anyway
        : null
  const colonIndex = keyword ? findSuiteColon(ll.tokens) : -1
  return { ll, keyword, body: [], inlineBody: false, colonIndex }
}

export function parse(src: string): ParseResult {
  const t = tokenize(src)
  const diagnostics = [...t.diagnostics]
  const lls = toLogicalLines(t)

  const root: Stmt[] = []
  const all: Stmt[] = []
  // Stack of open suites: the statement plus the indent its body must exceed.
  const stack: Array<{ stmt: Stmt | null; indent: number; children: Stmt[] }> = [
    { stmt: null, indent: -1, children: root }
  ]

  for (const ll of lls) {
    while (stack.length > 1 && ll.indent <= stack[stack.length - 1].indent) stack.pop()

    const parent = stack[stack.length - 1]
    const stmt = makeStmt(ll)
    parent.children.push(stmt)
    all.push(stmt)

    if (stmt.keyword) {
      if (stmt.colonIndex === -1) {
        const last = ll.tokens[ll.tokens.length - 1]
        diagnostics.push({
          ruleId: 'missing-colon',
          severity: 'error',
          line: last.line,
          col: last.endCol,
          endCol: last.endCol + 1,
          message: `A '${stmt.keyword}' line needs a ':' at the end.`,
          hint: `Like this:  ${stmt.keyword} ... :`
        })
      }

      const after = stmt.colonIndex >= 0 ? ll.tokens.slice(stmt.colonIndex + 1) : []
      if (after.length > 0) {
        // Inline suite, e.g. `if spaceZ > 10: spaceZ = 10`
        stmt.inlineBody = true
        for (const part of splitSemicolons(after)) {
          const child = makeStmt({ ...ll, tokens: part, indent: ll.indent + TAB_WIDTH })
          stmt.body.push(child)
          all.push(child)
        }
        stmt.ll.tokens = ll.tokens.slice(0, stmt.colonIndex + 1)
      } else {
        stack.push({ stmt, indent: ll.indent, children: stmt.body })
      }
    }
  }

  return { stmts: root, all, diagnostics, tokens: t.tokens, lines: t.lines }
}
