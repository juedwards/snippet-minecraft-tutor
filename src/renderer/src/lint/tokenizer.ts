import type { Diagnostic, Token } from './types'

export const KEYWORDS = new Set([
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
  'None',
  'True',
  'False'
])

/** Keywords that open an indented suite. */
export const COMPOUND_KEYWORDS = new Set([
  'if',
  'elif',
  'else',
  'while',
  'for',
  'def',
  'class',
  'try',
  'except',
  'finally',
  'with',
  'match',
  'case'
])

const STRING_PREFIXES = new Set(['r', 'b', 'u', 'f', 'rb', 'br', 'fr', 'rf', 'bR', 'Rb'])

const OPERATORS = [
  '**=',
  '//=',
  '>>=',
  '<<=',
  '...',
  '==',
  '!=',
  '<=',
  '>=',
  '//',
  '**',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '->',
  '<<',
  '>>',
  ':=',
  '+',
  '-',
  '*',
  '/',
  '%',
  '<',
  '>',
  '=',
  '(',
  ')',
  '[',
  ']',
  '{',
  '}',
  ',',
  ':',
  '.',
  ';',
  '@',
  '&',
  '|',
  '^',
  '~'
]

const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}' }
const CLOSE = new Set([')', ']', '}'])

export interface TokenizeResult {
  tokens: Token[]
  diagnostics: Diagnostic[]
  /** Physical line index (0-based) -> bracket nesting depth at the START of that line. */
  depthAtLineStart: number[]
  /** Physical line index (0-based) -> true when the previous line ended with a backslash. */
  continuedFromPrev: boolean[]
  lines: string[]
}

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch)
}
function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_]/.test(ch)
}

/**
 * Scans an entire source file into tokens. Comments are kept (the parser drops
 * them) so that rules which care about intent can still see them.
 */
export function tokenize(src: string): TokenizeResult {
  const lines = src.split(/\r\n|\r|\n/)
  const tokens: Token[] = []
  const diagnostics: Diagnostic[] = []
  const depthAtLineStart: number[] = []
  const continuedFromPrev: boolean[] = []

  // Stack of open brackets so we can report *which* one was never closed.
  const brackets: Token[] = []
  let continued = false

  for (let li = 0; li < lines.length; li++) {
    let text = lines[li]
    const lineNo = li + 1
    depthAtLineStart[li] = brackets.length
    continuedFromPrev[li] = continued
    continued = false

    let i = 0
    while (i < text.length) {
      const ch = text[i]

      if (ch === ' ' || ch === '\t' || ch === '\f') {
        i++
        continue
      }

      // Line continuation: a backslash as the final non-space character.
      if (ch === '\\' && text.slice(i + 1).trim() === '') {
        continued = true
        break
      }

      if (ch === '#') {
        tokens.push({
          type: 'comment',
          value: text.slice(i),
          line: lineNo,
          col: i + 1,
          endCol: text.length + 1
        })
        break
      }

      // Strings, with or without a prefix (r/b/u/f and pairs).
      if (ch === '"' || ch === "'") {
        const consumed = scanString(lines, li, i, '', tokens, diagnostics)
        if (consumed.line !== li) {
          // A triple-quoted string swallowed following lines; resync bookkeeping.
          for (let k = li + 1; k <= consumed.line; k++) {
            depthAtLineStart[k] = brackets.length
            continuedFromPrev[k] = false
          }
          li = consumed.line
          text = lines[li]
        }
        i = consumed.col
        continue
      }

      if (isIdentStart(ch)) {
        let j = i
        while (j < text.length && isIdentPart(text[j])) j++
        const word = text.slice(i, j)
        const next = text[j]
        if ((next === '"' || next === "'") && STRING_PREFIXES.has(word.toLowerCase())) {
          const consumed = scanString(lines, li, j, word, tokens, diagnostics)
          if (consumed.line !== li) {
            for (let k = li + 1; k <= consumed.line; k++) {
              depthAtLineStart[k] = brackets.length
              continuedFromPrev[k] = false
            }
            li = consumed.line
            text = lines[li]
          }
          i = consumed.col
          continue
        }
        tokens.push({
          type: KEYWORDS.has(word) ? 'keyword' : 'name',
          value: word,
          line: lineNo,
          col: i + 1,
          endCol: j + 1
        })
        i = j
        continue
      }

      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(text[i + 1] ?? ''))) {
        let j = i
        // Hex / binary / octal literals.
        if (ch === '0' && /[xXbBoO]/.test(text[i + 1] ?? '')) {
          j = i + 2
          while (j < text.length && /[0-9a-fA-F_]/.test(text[j])) j++
        } else {
          while (j < text.length && /[0-9_.]/.test(text[j])) j++
          if (/[eE]/.test(text[j] ?? '')) {
            j++
            if (/[+-]/.test(text[j] ?? '')) j++
            while (j < text.length && /[0-9_]/.test(text[j])) j++
          }
        }
        tokens.push({
          type: 'number',
          value: text.slice(i, j),
          line: lineNo,
          col: i + 1,
          endCol: j + 1
        })
        i = j
        continue
      }

      const op = OPERATORS.find((o) => text.startsWith(o, i))
      if (op) {
        const tok: Token = {
          type: 'op',
          value: op,
          line: lineNo,
          col: i + 1,
          endCol: i + op.length + 1
        }
        tokens.push(tok)
        if (OPEN[op]) {
          brackets.push(tok)
        } else if (CLOSE.has(op)) {
          const last = brackets.pop()
          if (!last) {
            diagnostics.push({
              ruleId: 'unbalanced-brackets',
              severity: 'error',
              line: lineNo,
              col: i + 1,
              endCol: i + 2,
              message: `There's a closing '${op}' here with no opening bracket to match it.`,
              hint: 'Every ) ] } needs a matching ( [ { earlier in the code.'
            })
          } else if (OPEN[last.value] !== op) {
            diagnostics.push({
              ruleId: 'unbalanced-brackets',
              severity: 'error',
              line: lineNo,
              col: i + 1,
              endCol: i + 2,
              message: `This '${op}' doesn't match the '${last.value}' opened on line ${last.line}.`,
              hint: `Try '${OPEN[last.value]}' instead.`
            })
          }
        }
        i += op.length
        continue
      }

      diagnostics.push({
        ruleId: 'syntax',
        severity: 'error',
        line: lineNo,
        col: i + 1,
        endCol: i + 2,
        message: `I don't understand the character '${ch}' here.`
      })
      i++
    }
  }

  for (const open of brackets) {
    diagnostics.push({
      ruleId: 'unbalanced-brackets',
      severity: 'error',
      line: open.line,
      col: open.col,
      endCol: open.endCol,
      message: `This '${open.value}' is never closed.`,
      hint: `Add a '${OPEN[open.value]}' to close it.`
    })
  }

  return { tokens, diagnostics, depthAtLineStart, continuedFromPrev, lines }
}

/**
 * Scans a string literal starting at lines[li][start]. Handles triple quotes that
 * run across several physical lines. Returns the position just past the string.
 */
function scanString(
  lines: string[],
  li: number,
  start: number,
  prefix: string,
  tokens: Token[],
  diagnostics: Diagnostic[]
): { line: number; col: number } {
  const text = lines[li]
  const quote = text[start + prefix.length]
  const triple = text.startsWith(quote.repeat(3), start + prefix.length)
  const delim = triple ? quote.repeat(3) : quote
  const raw = prefix.toLowerCase().includes('r')
  const startLine = li + 1
  const startCol = start + 1

  let curLine = li
  let i = start + prefix.length + delim.length
  let value = ''

  for (;;) {
    const cur = lines[curLine]
    if (cur === undefined) break
    if (i >= cur.length) {
      if (!triple) {
        diagnostics.push({
          ruleId: 'unterminated-string',
          severity: 'error',
          line: startLine,
          col: startCol,
          endCol: cur.length + 1,
          message: `This text is missing its closing ${quote} quote.`,
          hint: `Text always needs a quote at both ends, like ${quote}hello${quote}.`
        })
        tokens.push({
          type: 'string',
          value,
          prefix,
          line: startLine,
          col: startCol,
          endCol: cur.length + 1
        })
        return { line: curLine, col: cur.length }
      }
      curLine++
      i = 0
      value += '\n'
      continue
    }
    if (!raw && cur[i] === '\\') {
      value += cur.slice(i, i + 2)
      i += 2
      continue
    }
    if (cur.startsWith(delim, i)) {
      i += delim.length
      tokens.push({
        type: 'string',
        value,
        prefix,
        line: startLine,
        col: startCol,
        endCol: curLine === li ? i + 1 : i + 1
      })
      return { line: curLine, col: i }
    }
    value += cur[i]
    i++
  }

  diagnostics.push({
    ruleId: 'unterminated-string',
    severity: 'error',
    line: startLine,
    col: startCol,
    endCol: startCol + 3,
    message: 'This text block is never closed.',
    hint: `Add ${delim} to finish it.`
  })
  return { line: lines.length - 1, col: (lines[lines.length - 1] ?? '').length }
}
