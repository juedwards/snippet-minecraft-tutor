import { closest, findAttributes, findCalls } from '../analysis'
import { CONSTANTS, ENUMS, GLOBAL_FUNCTIONS, NAMESPACES, TYPE_NAMES } from '../api-catalog'
import type { ParseResult } from '../parser'
import type { Diagnostic } from '../types'

/**
 * Checks calls and attribute access against the MakeCode catalogue.
 *
 * Calibration: an unknown name that is a *near miss* for something we know is
 * almost certainly a typo, so it is reported confidently with a suggestion. An
 * unknown name that resembles nothing is more likely a gap in our catalogue
 * than a mistake by the child, so it stays a gentle warning.
 */
export function apiRules(parsed: ParseResult, definedNames: Set<string>): Diagnostic[] {
  const out: Diagnostic[] = []
  const namespaceNames = Object.keys(NAMESPACES)

  for (const stmt of parsed.all) {
    const tokens = stmt.ll.tokens
    if (tokens.length === 0) continue
    // Don't lint a `def` header's parameter list as if it were a call.
    const isDef = tokens[0].value === 'def'

    for (const call of findCalls(tokens)) {
      if (isDef && call.member === tokens[1]) continue

      if (call.receiver) {
        const ns = NAMESPACES[call.receiver.value]
        if (!ns) {
          // Could be a variable holding an object (e.g. `player_pos.get_value(...)`).
          if (definedNames.has(call.receiver.value)) continue
          if (ENUMS[call.receiver.value]) continue
          const suggestion = closest(call.receiver.value, namespaceNames)
          out.push({
            ruleId: 'unknown-namespace',
            severity: suggestion ? 'error' : 'warning',
            line: call.receiver.line,
            col: call.receiver.col,
            endCol: call.receiver.endCol,
            message: suggestion
              ? `There's no '${call.receiver.value}' in Minecraft. Did you mean '${suggestion}'?`
              : `I don't recognise '${call.receiver.value}'.`,
            hint: suggestion
              ? undefined
              : `The things you can use are: ${namespaceNames.join(', ')}.`
          })
          continue
        }

        const spec = ns[call.member.value]
        if (!spec) {
          const suggestion = closest(call.member.value, Object.keys(ns))
          out.push({
            ruleId: 'unknown-member',
            severity: suggestion ? 'error' : 'warning',
            line: call.member.line,
            col: call.member.col,
            endCol: call.member.endCol,
            message: suggestion
              ? `'${call.receiver.value}' has no '${call.member.value}'. Did you mean '${suggestion}'?`
              : `I don't recognise '${call.receiver.value}.${call.member.value}'.`,
            hint: suggestion
              ? `Try: ${call.receiver.value}.${suggestion}(...)`
              : 'Check the spelling, or look it up in the MakeCode block list.'
          })
          continue
        }

        out.push(...arityCheck(call, spec, `${call.receiver.value}.${call.member.value}`))
        continue
      }

      // A method on an expression we can't type — e.g. `player.position().get_value(...)`.
      if (call.isMethod) continue

      // Bare call: a global function, or a function the child defined.
      const name = call.member.value
      if (definedNames.has(name)) continue
      const spec = GLOBAL_FUNCTIONS[name]
      if (!spec) {
        const suggestion = closest(name, Object.keys(GLOBAL_FUNCTIONS))
        out.push({
          ruleId: 'undefined-name',
          severity: suggestion ? 'error' : 'warning',
          line: call.member.line,
          col: call.member.col,
          endCol: call.member.endCol,
          message: suggestion
            ? `There's no function called '${name}'. Did you mean '${suggestion}'?`
            : `You're calling '${name}', but I can't find where it's made.`,
          hint: suggestion ? undefined : `Define it first with:  def ${name}():`
        })
        continue
      }
      out.push(...arityCheck(call, spec, name))
    }

    // `Axis.X`, `TurnDirection.LEFT` and friends.
    for (const ref of findAttributes(tokens)) {
      if (ref.isCall) continue
      const members = ENUMS[ref.receiver.value]
      if (!members) continue
      if (members.includes(ref.member.value)) continue
      const suggestion = closest(ref.member.value, members)
      out.push({
        ruleId: 'unknown-member',
        severity: suggestion ? 'error' : 'warning',
        line: ref.member.line,
        col: ref.member.col,
        endCol: ref.member.endCol,
        message: suggestion
          ? `'${ref.receiver.value}' has no '${ref.member.value}'. Did you mean '${suggestion}'?`
          : `'${ref.receiver.value}.${ref.member.value}' isn't one I know.`,
        hint: `The choices are: ${members.join(', ')}.`
      })
    }

    // Bare ALL_CAPS names: block and direction constants.
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (tok.type !== 'name') continue
      if (tokens[i - 1]?.value === '.') continue
      if (!/^[A-Z][A-Z0-9_]*$/.test(tok.value)) continue
      if (CONSTANTS.has(tok.value) || ENUMS[tok.value] || definedNames.has(tok.value)) continue

      const suggestion = closest(tok.value, CONSTANTS, 2)
      out.push({
        ruleId: 'unknown-constant',
        severity: 'warning',
        line: tok.line,
        col: tok.col,
        endCol: tok.endCol,
        message: suggestion
          ? `I don't know a block called '${tok.value}'. Did you mean '${suggestion}'?`
          : `I don't know a block called '${tok.value}'.`,
        hint: suggestion
          ? undefined
          : "It might still be real — I don't know every block. Check the block picker in MakeCode."
      })
    }

    // Type annotations: `def f(n: number)`.
    if (isDef) {
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].value !== ':' || tokens[i + 1]?.type !== 'name') continue
        const typeTok = tokens[i + 1]
        if (TYPE_NAMES.has(typeTok.value) || definedNames.has(typeTok.value)) continue
        const suggestion = closest(typeTok.value, TYPE_NAMES)
        if (suggestion) {
          out.push({
            ruleId: 'unknown-member',
            severity: 'warning',
            line: typeTok.line,
            col: typeTok.col,
            endCol: typeTok.endCol,
            message: `'${typeTok.value}' isn't a type MakeCode knows. Did you mean '${suggestion}'?`
          })
        }
      }
    }
  }

  return out
}

function arityCheck(
  call: ReturnType<typeof findCalls>[number],
  spec: { min: number; max: number; usage?: string; checkArity?: boolean },
  label: string
): Diagnostic[] {
  if (!spec.checkArity) return []
  if (call.argCount < 0) return []
  if (call.argCount >= spec.min && call.argCount <= spec.max) return []

  const need =
    spec.min === spec.max
      ? `${spec.min} thing${spec.min === 1 ? '' : 's'}`
      : `between ${spec.min} and ${spec.max} things`
  return [
    {
      ruleId: 'arity',
      severity: 'error',
      line: call.member.line,
      col: call.member.col,
      endCol: (call.close ?? call.open).endCol,
      message: `'${label}' needs ${need} inside the brackets, but got ${call.argCount}.`,
      hint: spec.usage ? `Like this:  ${spec.usage}` : undefined
    }
  ]
}
