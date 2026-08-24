import { closest } from '../analysis'
import { CONSTANTS, ENUMS, GLOBAL_FUNCTIONS, NAMESPACES, TYPE_NAMES } from '../api-catalog'
import type { ParseResult } from '../parser'
import type { Diagnostic } from '../types'

const PYTHON_LITERALS = new Set(['None', 'True', 'False', 'self'])

/** Variables used but never given a value, plus the "nothing runs yet" nudge. */
export function nameRules(parsed: ParseResult, definedNames: Set<string>): Diagnostic[] {
  const out: Diagnostic[] = []
  const seen = new Set<string>()

  const known = (name: string): boolean =>
    definedNames.has(name) ||
    PYTHON_LITERALS.has(name) ||
    name in NAMESPACES ||
    name in GLOBAL_FUNCTIONS ||
    name in ENUMS ||
    CONSTANTS.has(name) ||
    TYPE_NAMES.has(name) ||
    name === '_'

  for (const stmt of parsed.all) {
    const tokens = stmt.ll.tokens
    if (tokens.length === 0) continue
    if (tokens[0].value === 'def' || tokens[0].value === 'global') continue

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (tok.type !== 'name') continue
      if (tokens[i - 1]?.value === '.') continue
      if (tokens[i + 1]?.value === '(') continue // calls are handled by apiRules
      if (/^[A-Z][A-Z0-9_]*$/.test(tok.value)) continue // constants handled by apiRules
      if (known(tok.value)) continue
      if (seen.has(tok.value)) continue
      seen.add(tok.value)

      const suggestion = closest(tok.value, definedNames)
      out.push({
        ruleId: 'undefined-name',
        severity: 'warning',
        line: tok.line,
        col: tok.col,
        endCol: tok.endCol,
        message: suggestion
          ? `'${tok.value}' hasn't been given a value. Did you mean '${suggestion}'?`
          : `'${tok.value}' is used here, but never given a value.`,
        hint: suggestion ? undefined : `Try setting it first, like:  ${tok.value} = 0`
      })
    }
  }

  return out
}

const EVENT_REGISTRARS = [
  'player.on_chat',
  'player.on_travelled',
  'player.on_item_interacted',
  'player.on_died',
  'gameplay.on_chat_command',
  'blocks.on_block_placed',
  'blocks.on_block_broken',
  'loops.forever',
  'loops.every_interval',
  'agent.on_command',
  'mobs.on_mob_killed'
]

/** Nudges the child to connect their code to something that runs it. */
export function eventHandlerRule(parsed: ParseResult, source: string): Diagnostic[] {
  if (source.trim().length === 0) return []
  if (EVENT_REGISTRARS.some((r) => source.includes(r))) return []
  const lastStmt = parsed.all[parsed.all.length - 1]
  if (!lastStmt) return []
  return [
    {
      ruleId: 'no-event-handler',
      severity: 'info',
      line: lastStmt.ll.line,
      col: 1,
      endCol: 2,
      message: 'Nothing here will run in Minecraft yet.',
      hint: 'Connect your function to a chat command at the bottom, like:  player.on_chat("go", my_function)'
    }
  ]
}
