import type { ParseResult, Stmt } from '../parser'
import type { Diagnostic, Token } from '../types'

const COMPARISON_SAFE = new Set(['==', '!=', '<=', '>=', ':='])

function span(tok: Token): Pick<Diagnostic, 'line' | 'col' | 'endCol'> {
  return { line: tok.line, col: tok.col, endCol: tok.endCol }
}

/** Indentation consistency, empty suites, and `=` where `==` was meant. */
export function structureRules(parsed: ParseResult): Diagnostic[] {
  const out: Diagnostic[] = []

  let sawSpaces = false
  let sawTabs = false
  for (const stmt of parsed.all) {
    if (stmt.ll.usesTab) sawTabs = true
    if (stmt.ll.rawIndent.includes(' ')) sawSpaces = true
  }
  if (sawTabs && sawSpaces) {
    const first = parsed.all.find((s) => s.ll.usesTab)
    if (first) {
      out.push({
        ruleId: 'mixed-tabs',
        severity: 'warning',
        line: first.ll.line,
        col: 1,
        endCol: first.ll.rawIndent.length + 1,
        message: 'This file mixes tabs and spaces for indenting.',
        hint: 'Pick one and stick to it — spaces are the usual choice. Mixed indenting confuses MakeCode.'
      })
    }
  }

  walk(parsed.stmts, out)
  return out
}

function walk(stmts: Stmt[], out: Diagnostic[]): void {
  for (const stmt of stmts) {
    if (stmt.keyword && stmt.body.length === 0 && stmt.colonIndex !== -1) {
      const tok = stmt.ll.tokens[0]
      out.push({
        ruleId: 'empty-block',
        severity: 'error',
        ...span(tok),
        message: `This '${stmt.keyword}' doesn't have anything to do.`,
        hint: 'Add at least one indented line underneath it (four spaces in), or write `pass`.'
      })
    }

    if (stmt.keyword === 'if' || stmt.keyword === 'elif' || stmt.keyword === 'while') {
      const end = stmt.colonIndex === -1 ? stmt.ll.tokens.length : stmt.colonIndex
      let depth = 0
      for (let i = 1; i < end; i++) {
        const tok = stmt.ll.tokens[i]
        if (tok.value === '(' || tok.value === '[' || tok.value === '{') depth++
        else if (tok.value === ')' || tok.value === ']' || tok.value === '}') depth--
        else if (tok.value === '=' && depth === 0 && !COMPARISON_SAFE.has(tok.value)) {
          out.push({
            ruleId: 'assign-in-condition',
            severity: 'error',
            ...span(tok),
            message: `A '${stmt.keyword}' test needs '==' to compare, not '=' .`,
            hint: "One '=' means 'put this value in the box'. Two '==' means 'are these the same?'"
          })
        }
      }
    }

    // Children of an indented suite must all line up with each other.
    if (!stmt.inlineBody && stmt.body.length > 1) {
      const expected = stmt.body[0].ll.indent
      for (const child of stmt.body.slice(1)) {
        if (child.ll.indent !== expected) {
          out.push({
            ruleId: 'bad-indent',
            severity: 'error',
            line: child.ll.line,
            col: 1,
            endCol: child.ll.rawIndent.length + 1,
            message: 'This line doesn’t line up with the ones around it.',
            hint: `The lines in this block start ${expected} spaces in, but this one starts ${child.ll.indent} spaces in.`
          })
        }
      }
    }

    walk(stmt.body, out)
  }
}
