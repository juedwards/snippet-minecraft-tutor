import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { errorsOnly, lint } from './index'
import { tokenize } from './tokenizer'
import { parse } from './parser'
import { DEFAULT_CODE, LESSONS } from '../lessons/lessons'

const FIXTURE_DIR = join(__dirname, '../../../../fixtures')
const fixtures = readdirSync(FIXTURE_DIR).filter((f) => f.endsWith('.py'))

describe('real MakeCode programs lint clean', () => {
  it('finds the fixture corpus', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(12)
  })

  for (const name of fixtures) {
    it(`${name} has no errors`, () => {
      const src = readFileSync(join(FIXTURE_DIR, name), 'utf8')
      const errors = errorsOnly(lint(src))
      const detail = errors
        .map((e) => `  ${name}:${e.line}:${e.col} [${e.ruleId}] ${e.message}`)
        .join('\n')
      expect(errors, `\n${detail}`).toHaveLength(0)
    })
  }
})

function ruleIds(src: string): string[] {
  return lint(src).map((d) => d.ruleId)
}

describe('MakeCode subset violations', () => {
  it('rejects import', () => {
    expect(ruleIds('import random\n')).toContain('no-import')
  })

  it('rejects from-import', () => {
    expect(ruleIds('from math import sqrt\n')).toContain('no-import')
  })

  it('rejects classes', () => {
    expect(ruleIds('class Dog:\n    pass\n')).toContain('unsupported-syntax')
  })

  it('rejects try/except', () => {
    expect(ruleIds('try:\n    x = 1\nexcept:\n    pass\n')).toContain('unsupported-syntax')
  })

  it('rejects f-strings', () => {
    expect(ruleIds('name = "a"\nplayer.say(f"hi {name}")\n')).toContain('unsupported-syntax')
  })

  it('rejects list comprehensions', () => {
    expect(ruleIds('nums = [x for x in range(3)]\n')).toContain('unsupported-syntax')
  })

  it('rejects set literals', () => {
    expect(ruleIds('colours = {1, 2, 3}\n')).toContain('unsupported-syntax')
  })

  it('rejects decorators', () => {
    expect(ruleIds('@thing\ndef f():\n    pass\n')).toContain('unsupported-syntax')
  })

  it('allows dict literals', () => {
    expect(ruleIds('ages = {"a": 1}\n')).not.toContain('unsupported-syntax')
  })

  it('allows global, which real MakeCode programs use', () => {
    const src = 'x = 0\n\ndef f():\n    global x\n    x = 1\n\nplayer.on_chat("go", f)\n'
    expect(errorsOnly(lint(src))).toHaveLength(0)
  })
})

describe('API typo detection', () => {
  it('suggests agent for agnet', () => {
    const d = lint('agnet.move(FORWARD, 1)\n').find((x) => x.ruleId === 'unknown-namespace')
    expect(d?.severity).toBe('error')
    expect(d?.message).toContain("Did you mean 'agent'")
  })

  it('suggests move for moveto', () => {
    const d = lint('agent.moveto(FORWARD, 1)\n').find((x) => x.ruleId === 'unknown-member')
    expect(d?.message).toContain("Did you mean 'move'")
  })

  it('suggests STONE for STON', () => {
    const d = lint('agent.set_item(STON, 64, 1)\n').find((x) => x.ruleId === 'unknown-constant')
    expect(d?.message).toContain("Did you mean 'STONE'")
  })

  it('flags an unknown block only as a warning', () => {
    const d = lint('agent.set_item(ZZZZQQ_BLOCK, 64, 1)\n').find(
      (x) => x.ruleId === 'unknown-constant'
    )
    expect(d?.severity).toBe('warning')
  })

  it('checks Axis members', () => {
    const d = lint('x = player.position().get_value(Axis.W)\n').find(
      (x) => x.ruleId === 'unknown-member'
    )
    expect(d?.message).toContain('Axis')
  })

  it('does not flag a method chained off a call', () => {
    // player.position() returns a Position; we don't model its type, so
    // get_value must not be mistaken for an undefined global function.
    const src = 'x = player.position().get_value(Axis.X)\n'
    expect(lint(src).filter((d) => d.severity !== 'info')).toHaveLength(0)
  })

  it("does not flag methods on the child's own variables", () => {
    const src = 'p = player.position()\nx = p.get_value(Axis.X)\n'
    expect(errorsOnly(lint(src))).toHaveLength(0)
  })
})

describe('argument counts', () => {
  it('catches agent.move with one argument', () => {
    const d = lint('agent.move(FORWARD)\n').find((x) => x.ruleId === 'arity')
    expect(d?.message).toContain('needs 2 things')
    expect(d?.hint).toContain('agent.move(FORWARD, 1)')
  })

  it('accepts agent.move with two arguments', () => {
    expect(ruleIds('agent.move(FORWARD, 1)\n')).not.toContain('arity')
  })

  it('does not check arity for signatures we are unsure of', () => {
    expect(ruleIds('blocks.fill(STONE, pos(0,0,0), pos(1,1,1))\n')).not.toContain('arity')
  })
})

describe('structure', () => {
  it('catches a missing colon', () => {
    expect(ruleIds('if x > 1\n    y = 2\n')).toContain('missing-colon')
  })

  it('catches = used instead of ==', () => {
    expect(ruleIds('x = 1\nif x = 1:\n    y = 2\n')).toContain('assign-in-condition')
  })

  it('catches an unclosed bracket', () => {
    expect(ruleIds('agent.move(FORWARD, 1\n')).toContain('unbalanced-brackets')
  })

  it('catches an unterminated string', () => {
    expect(ruleIds('player.say("hello)\n')).toContain('unterminated-string')
  })

  it('catches an empty block', () => {
    expect(ruleIds('def f():\n')).toContain('empty-block')
  })

  it('accepts an inline suite', () => {
    const src = 'x = 1\nif x > 10: x = 10\nplayer.on_chat("go", f)\ndef f():\n    pass\n'
    expect(ruleIds(src)).not.toContain('missing-colon')
    expect(ruleIds(src)).not.toContain('empty-block')
  })

  it('accepts a type annotation on a parameter', () => {
    const src =
      'def build(depth: number):\n    agent.move(FORWARD, depth)\n\nplayer.on_chat("go", build)\n'
    expect(errorsOnly(lint(src))).toHaveLength(0)
  })
})

describe('tokenizer edge cases', () => {
  it('ignores # inside a string', () => {
    const { tokens } = tokenize('player.say("a # b")\n')
    expect(tokens.filter((t) => t.type === 'comment')).toHaveLength(0)
  })

  it('handles quotes inside quotes', () => {
    const { diagnostics } = tokenize(`player.say("it's fine")\n`)
    expect(diagnostics).toHaveLength(0)
  })

  it('joins a statement split across brackets', () => {
    const parsed = parse('agent.set_item(\n    STONE,\n    64,\n    1\n)\n')
    expect(parsed.all).toHaveLength(1)
  })

  it('joins a backslash continuation', () => {
    const parsed = parse('x = 1 + \\\n    2\n')
    expect(parsed.all).toHaveLength(1)
  })

  it('handles a triple-quoted docstring', () => {
    const parsed = parse('"""notes\nmore notes\n"""\nx = 1\n')
    expect(parsed.diagnostics).toHaveLength(0)
  })
})

describe('event handler nudge', () => {
  it('nudges when nothing is wired up', () => {
    expect(ruleIds('agent.move(FORWARD, 1)\n')).toContain('no-event-handler')
  })

  it('stays quiet once on_chat is present', () => {
    const src = 'def go():\n    agent.move(FORWARD, 1)\n\nplayer.on_chat("go", go)\n'
    expect(ruleIds(src)).not.toContain('no-event-handler')
  })

  it('stays quiet on empty input', () => {
    expect(lint('')).toHaveLength(0)
  })
})

describe('the code we ship to children', () => {
  it('the default editor contents lint clean', () => {
    const errors = errorsOnly(lint(DEFAULT_CODE))
    expect(errors, errors.map((e) => `${e.line}: ${e.message}`).join('\n')).toHaveLength(0)
  })

  for (const lesson of LESSONS) {
    it(`${lesson.id} starter code lints clean`, () => {
      const errors = errorsOnly(lint(lesson.starterCode))
      expect(errors, errors.map((e) => `${e.line}: ${e.message}`).join('\n')).toHaveLength(0)
    })

    it(`${lesson.id} starter code indents with four spaces`, () => {
      // A stray reformat once flattened this to a single space, which teaches
      // children the wrong habit and is painful to fix by hand in MakeCode.
      // Uses logical lines so a list aligned under its opening bracket — which
      // is deliberate, not a block indent — doesn't count.
      for (const stmt of parse(lesson.starterCode).all) {
        expect(stmt.ll.indent % 4, `line ${stmt.ll.line}`).toBe(0)
        expect(stmt.ll.usesTab, `line ${stmt.ll.line} uses a tab`).toBe(false)
      }
    })
  }
})
