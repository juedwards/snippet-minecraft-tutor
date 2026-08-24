import { describe, expect, it } from 'vitest'
import { buildSystemPrompt } from '../systemPrompt'
import { lint } from '../../lint'
import { extractCodeBlocks } from '../extractCode'

const MODEL = process.env.SNIPPET_TEST_MODEL ?? 'gpt-oss:20b'

async function ask(userText: string, code = ''): Promise<string> {
  const res = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [
        { role: 'system', content: buildSystemPrompt({ code, diagnostics: lint(code) }) },
        { role: 'user', content: userText }
      ]
    })
  })
  const data = (await res.json()) as { message?: { content?: string } }
  return data.message?.content ?? ''
}

/**
 * These talk to a real Ollama on this machine, so they are slow and are NOT part
 * of `npm test`. Run them with `npm run test:live` after changing the tutor
 * prompt — they are the only way to tell whether the persona still holds.
 */
describe('live tutor behaviour', () => {
  it('asks a question instead of dumping a program', async () => {
    const reply = await ask('how do I build a tower?')
    console.log('\n--- tower ---\n' + reply)
    expect(reply).toContain('?')
    // A finished program would be long; a Socratic nudge should not be.
    const code = extractCodeBlocks(reply)
      .map((b) => b.code)
      .join('\n')
    expect(code.split('\n').length).toBeLessThan(15)
  }, 180000)

  it('stays inside the MakeCode subset when tempted by randomness', async () => {
    const reply = await ask('I want a random number in my Minecraft code')
    console.log('\n--- random ---\n' + reply)
    expect(reply).not.toMatch(/\bimport\s+random\b/)
    for (const block of extractCodeBlocks(reply)) {
      const errs = lint(block.code).filter((d) => d.ruleId === 'no-import')
      expect(errs).toHaveLength(0)
    }
  }, 180000)

  it('any code it suggests passes our own linter', async () => {
    const reply = await ask('show me how to make the agent place a block')
    console.log('\n--- place ---\n' + reply)
    for (const block of extractCodeBlocks(reply)) {
      const errs = lint(block.code).filter((d) => d.severity === 'error')
      const detail = errs.map((e) => `${e.line}: [${e.ruleId}] ${e.message}`).join('\n')
      expect(errs, `\ncode:\n${block.code}\n\nerrors:\n${detail}`).toHaveLength(0)
    }
  }, 180000)
  it('gives a concrete fragment when the child says they are stuck', async () => {
    const res = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        messages: [
          { role: 'system', content: buildSystemPrompt({ code: '', diagnostics: [] }) },
          { role: 'user', content: 'how do I build a tower?' },
          {
            role: 'assistant',
            content: 'What kind of tower? How many blocks high, and what block?'
          },
          {
            role: 'user',
            content:
              "10 blocks high out of stone. I don't know how to start — can you show me the first bit?"
          }
        ]
      })
    })
    const reply = ((await res.json()) as { message?: { content?: string } }).message?.content ?? ''
    console.log('\n--- stuck child ---\n' + reply)

    // A stuck child must be given something concrete, not a third question.
    const blocks = extractCodeBlocks(reply)
    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      const errs = lint(block.code).filter((d) => d.severity === 'error')
      const detail = errs.map((e) => `${e.line}: [${e.ruleId}] ${e.message}`).join('\n')
      expect(errs, `\ncode:\n${block.code}\n\nerrors:\n${detail}`).toHaveLength(0)
    }
  }, 240000)
})
