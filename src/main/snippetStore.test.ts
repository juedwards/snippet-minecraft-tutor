import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { deleteSnippet, getProgress, listSnippets, saveSnippet, setProgress } from './snippetStore'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snippet-store-'))
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe("saving a pupil's code", () => {
  it('saves and reads back', () => {
    const saved = saveSnippet(dir, 'My tower', 'agent.move(FORWARD, 1)\n')
    expect(saved.id).toBeTruthy()

    const all = listSnippets(dir)
    expect(all).toHaveLength(1)
    expect(all[0].title).toBe('My tower')
    expect(all[0].code).toBe('agent.move(FORWARD, 1)\n')
  })

  it('survives a restart', () => {
    saveSnippet(dir, 'Tower', 'a')
    // A fresh read from disk is exactly what a relaunch does.
    expect(listSnippets(dir)).toHaveLength(1)
  })

  it('keeps several programs apart', () => {
    saveSnippet(dir, 'One', 'a')
    saveSnippet(dir, 'Two', 'b')
    expect(
      listSnippets(dir)
        .map((s) => s.title)
        .sort()
    ).toEqual(['One', 'Two'])
  })

  it('updates in place when given an id, rather than duplicating', () => {
    const first = saveSnippet(dir, 'Tower', 'version one')
    const second = saveSnippet(dir, 'Tower', 'version two', first.id)

    expect(second.id).toBe(first.id)
    const all = listSnippets(dir)
    expect(all).toHaveLength(1)
    expect(all[0].code).toBe('version two')
  })

  it('creates a new snippet when the id is unknown', () => {
    saveSnippet(dir, 'One', 'a')
    saveSnippet(dir, 'Two', 'b', 'an-id-that-does-not-exist')
    expect(listSnippets(dir)).toHaveLength(2)
  })

  it('lists newest first', () => {
    // Written straight to disk with known timestamps: two saves in quick
    // succession can share a millisecond, which would make this flaky.
    writeFileSync(
      join(dir, 'snippets.json'),
      JSON.stringify([
        { id: 'a', title: 'Oldest', code: '', createdAt: 1000, updatedAt: 1000 },
        { id: 'c', title: 'Newest', code: '', createdAt: 3000, updatedAt: 3000 },
        { id: 'b', title: 'Middle', code: '', createdAt: 2000, updatedAt: 2000 }
      ]),
      'utf8'
    )
    expect(listSnippets(dir).map((s) => s.title)).toEqual(['Newest', 'Middle', 'Oldest'])
  })

  it('deletes', () => {
    const one = saveSnippet(dir, 'One', 'a')
    saveSnippet(dir, 'Two', 'b')
    deleteSnippet(dir, one.id)
    expect(listSnippets(dir).map((s) => s.title)).toEqual(['Two'])
  })

  it('preserves code exactly, including indentation', () => {
    const code = 'def go():\n    for i in range(3):\n        agent.move(FORWARD, 1)\n'
    const saved = saveSnippet(dir, 'Loop', code)
    expect(listSnippets(dir)[0].code).toBe(code)
    expect(saved.code).toBe(code)
  })
})

describe('resilience', () => {
  it('returns an empty list when nothing is saved yet', () => {
    expect(listSnippets(dir)).toEqual([])
  })

  it('recovers from a corrupted snippets file', () => {
    writeFileSync(join(dir, 'snippets.json'), '{not json', 'utf8')
    expect(listSnippets(dir)).toEqual([])
    // ...and saving still works afterwards.
    saveSnippet(dir, 'Fresh', 'a')
    expect(listSnippets(dir)).toHaveLength(1)
  })

  it('recovers from a corrupted progress file', () => {
    writeFileSync(join(dir, 'progress.json'), 'nonsense', 'utf8')
    expect(getProgress(dir)).toEqual({})
  })
})

describe('progress', () => {
  it('keeps other settings when one is patched', () => {
    setProgress(dir, { editorFontSize: 20, lastModel: 'gpt-oss:20b' })
    setProgress(dir, { lastCode: 'x = 1' })
    const p = getProgress(dir)
    expect(p.editorFontSize).toBe(20)
    expect(p.lastModel).toBe('gpt-oss:20b')
    expect(p.lastCode).toBe('x = 1')
  })
})

describe('settings left over from removed features', () => {
  it('drops keys we no longer recognise', () => {
    writeFileSync(
      join(dir, 'progress.json'),
      JSON.stringify({
        lessons: { tower: 2 },
        theme: 'dark',
        lastCode: 'x = 1',
        editorFontSize: 18
      }),
      'utf8'
    )

    const progress = getProgress(dir)
    expect(Object.keys(progress).sort()).toEqual(['editorFontSize', 'lastCode'])
    expect(progress.lastCode).toBe('x = 1')
    expect(progress.editorFontSize).toBe(18)
  })

  it('does not write the stale keys back out', () => {
    writeFileSync(
      join(dir, 'progress.json'),
      JSON.stringify({ lessons: {}, theme: 'dark' }),
      'utf8'
    )
    setProgress(dir, { lastCode: 'y = 2' })
    const onDisk = JSON.parse(readFileSync(join(dir, 'progress.json'), 'utf8'))
    expect(Object.keys(onDisk)).toEqual(['lastCode'])
  })
})
