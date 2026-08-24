import { UNSUPPORTED_FEATURES } from '../api-catalog'
import type { ParseResult } from '../parser'
import type { Diagnostic } from '../types'

/**
 * Rules for the parts of Python that MakeCode's Static Python simply doesn't
 * have: imports, classes, exceptions, comprehensions, f-strings, and friends.
 */
export function subsetRules(parsed: ParseResult): Diagnostic[] {
  const out: Diagnostic[] = []

  for (const stmt of parsed.all) {
    const t = stmt.ll.tokens
    if (t.length === 0) continue
    const head = t[0]

    if (head.value === 'import' || (head.value === 'from' && t.some((x) => x.value === 'import'))) {
      const moduleName = head.value === 'import' ? t[1]?.value : t[1]?.value
      out.push({
        ruleId: 'no-import',
        severity: 'error',
        line: head.line,
        col: head.col,
        endCol: t[t.length - 1].endCol,
        message: "MakeCode doesn't allow `import` — there are no libraries to load.",
        hint:
          moduleName === 'random'
            ? 'For random numbers use `randint(1, 10)` or `Math.random()` — they’re already built in.'
            : moduleName === 'math'
              ? 'Maths lives on the built-in `Math` object, e.g. `Math.sqrt(16)`.'
              : 'Everything you need is already there: `agent`, `player`, `blocks`, `builder`, `Math`.'
      })
      continue
    }

    // `@decorator`
    if (head.value === '@') {
      out.push({
        ruleId: 'unsupported-syntax',
        severity: 'error',
        line: head.line,
        col: head.col,
        endCol: t[t.length - 1].endCol,
        message: "MakeCode doesn't support decorators (the `@` line).",
        hint: 'Just call the function normally instead.'
      })
      continue
    }

    const feature = UNSUPPORTED_FEATURES[head.value]
    if (feature && head.type === 'keyword') {
      out.push({
        ruleId: 'unsupported-syntax',
        severity: 'error',
        line: head.line,
        col: head.col,
        endCol: head.endCol,
        message: `${feature.label} don’t work in Minecraft MakeCode Python.`,
        hint: feature.alternative
      })
      continue
    }

    // Keywords that can appear mid-statement: `lambda`, `yield`, `await`.
    for (const tok of t) {
      if (tok.type !== 'keyword') continue
      if (tok === head) continue
      const mid = UNSUPPORTED_FEATURES[tok.value]
      if (mid && (tok.value === 'lambda' || tok.value === 'yield' || tok.value === 'await')) {
        out.push({
          ruleId: 'unsupported-syntax',
          severity: 'error',
          line: tok.line,
          col: tok.col,
          endCol: tok.endCol,
          message: `${mid.label} don’t work in Minecraft MakeCode Python.`,
          hint: mid.alternative
        })
      }
    }

    // f-strings
    for (const tok of t) {
      if (tok.type === 'string' && tok.prefix && tok.prefix.toLowerCase().includes('f')) {
        out.push({
          ruleId: 'unsupported-syntax',
          severity: 'error',
          line: tok.line,
          col: tok.col,
          endCol: tok.endCol,
          message: "MakeCode doesn't support f-strings.",
          hint: 'Join text with + and str(), like: player.say("Score: " + str(score))'
        })
      }
    }

    // Comprehensions and set literals.
    out.push(...bracketLiteralRules(stmt.ll.tokens))
  }

  return out
}

const OPENERS: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

function bracketLiteralRules(tokens: import('../types').Token[]): Diagnostic[] {
  const out: Diagnostic[] = []
  const stack: Array<{ tok: import('../types').Token; sawColon: boolean; sawContent: boolean }> = []

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    if (OPENERS[tok.value]) {
      stack.push({ tok, sawColon: false, sawContent: false })
      continue
    }
    if (tok.value === ')' || tok.value === ']' || tok.value === '}') {
      const open = stack.pop()
      if (open && open.tok.value === '{' && !open.sawColon && open.sawContent) {
        out.push({
          ruleId: 'unsupported-syntax',
          severity: 'error',
          line: open.tok.line,
          col: open.tok.col,
          endCol: tok.endCol,
          message: "MakeCode doesn't have sets (the { } with no colons).",
          hint: 'Use a list with square brackets instead: [1, 2, 3]'
        })
      }
      continue
    }
    const top = stack[stack.length - 1]
    if (top) {
      if (tok.value === ':') top.sawColon = true
      if (tok.type !== 'op' || tok.value === ',') top.sawContent = true

      // `[x for x in ...]` — a `for` inside brackets is a comprehension.
      if (tok.value === 'for' && tok.type === 'keyword') {
        out.push({
          ruleId: 'unsupported-syntax',
          severity: 'error',
          line: top.tok.line,
          col: top.tok.col,
          endCol: tok.endCol,
          message: "MakeCode doesn't support comprehensions (a `for` inside brackets).",
          hint: 'Make an empty list first, then use a normal `for` loop and `.append(...)` to fill it.'
        })
      }
    }
  }

  return out
}
