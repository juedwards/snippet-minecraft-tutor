import { collectDefinedNames } from './analysis'
import { RULE_SEVERITY } from './api-catalog'
import { parse } from './parser'
import { apiRules } from './rules/api'
import { eventHandlerRule, nameRules } from './rules/names'
import { structureRules } from './rules/structure'
import { subsetRules } from './rules/subset'
import type { Diagnostic } from './types'

export * from './types'
export { parse } from './parser'

/**
 * Lints a MakeCode Python program.
 *
 * Diagnostics are returned sorted by position, with each rule's configured
 * severity applied (see RULE_SEVERITY in api-catalog.ts) and duplicates at the
 * same position removed.
 */
export function lint(source: string): Diagnostic[] {
  const parsed = parse(source)
  const definedNames = collectDefinedNames(parsed.all)

  const raw: Diagnostic[] = [
    ...parsed.diagnostics,
    ...structureRules(parsed),
    ...subsetRules(parsed),
    ...apiRules(parsed, definedNames),
    ...nameRules(parsed, definedNames),
    ...eventHandlerRule(parsed, source)
  ]

  const seen = new Set<string>()
  const out: Diagnostic[] = []
  for (const d of raw) {
    const configured = RULE_SEVERITY[d.ruleId]
    if (configured === 'off') continue
    // A rule may deliberately downgrade itself below its configured ceiling
    // (e.g. an unknown name with no near miss), so keep the gentler of the two.
    const severity = d.severity === 'warning' && configured === 'error' ? d.severity : configured
    const key = `${d.ruleId}:${d.line}:${d.col}:${d.message}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ...d, severity })
  }

  out.sort((a, b) => a.line - b.line || a.col - b.col)
  return out
}

export function errorsOnly(diagnostics: Diagnostic[]): Diagnostic[] {
  return diagnostics.filter((d) => d.severity === 'error')
}

/** One-line summary for the chat context and the problems panel header. */
export function summarize(diagnostics: Diagnostic[]): string {
  const errors = diagnostics.filter((d) => d.severity === 'error').length
  const warnings = diagnostics.filter((d) => d.severity === 'warning').length
  if (errors === 0 && warnings === 0) return 'No problems found.'
  const parts: string[] = []
  if (errors) parts.push(`${errors} error${errors === 1 ? '' : 's'}`)
  if (warnings) parts.push(`${warnings} warning${warnings === 1 ? '' : 's'}`)
  return parts.join(', ')
}
