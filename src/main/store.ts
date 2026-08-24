import { app, ipcMain } from 'electron'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Progress, Snippet } from '../shared/types'

const DEFAULT_PROGRESS: Progress = { lessons: {} }

function dataPath(file: string): string {
  return join(app.getPath('userData'), file)
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(dataPath(file), 'utf8')) as T
  } catch {
    return fallback
  }
}

/** Writes via a temp file + rename so a crash can't leave a half-written file. */
function writeJson(file: string, value: unknown): void {
  const target = dataPath(file)
  mkdirSync(dirname(target), { recursive: true })
  const tmp = `${target}.tmp`
  writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
  renameSync(tmp, target)
}

export function registerStoreHandlers(): void {
  ipcMain.handle('snippets:list', (): Snippet[] => {
    const all = readJson<Snippet[]>('snippets.json', [])
    return [...all].sort((a, b) => b.updatedAt - a.updatedAt)
  })

  ipcMain.handle('snippets:save', (_e, title: string, code: string, id?: string): Snippet => {
    const all = readJson<Snippet[]>('snippets.json', [])
    const now = Date.now()
    const existing = id ? all.find((s) => s.id === id) : undefined

    if (existing) {
      existing.title = title
      existing.code = code
      existing.updatedAt = now
      writeJson('snippets.json', all)
      return existing
    }

    const snippet: Snippet = { id: randomUUID(), title, code, createdAt: now, updatedAt: now }
    all.push(snippet)
    writeJson('snippets.json', all)
    return snippet
  })

  ipcMain.handle('snippets:delete', (_e, id: string): void => {
    const all = readJson<Snippet[]>('snippets.json', [])
    writeJson(
      'snippets.json',
      all.filter((s) => s.id !== id)
    )
  })

  ipcMain.handle('progress:get', (): Progress =>
    readJson<Progress>('progress.json', DEFAULT_PROGRESS)
  )

  ipcMain.handle('progress:set', (_e, patch: Partial<Progress>): Progress => {
    const current = readJson<Progress>('progress.json', DEFAULT_PROGRESS)
    const next: Progress = {
      ...current,
      ...patch,
      lessons: { ...current.lessons, ...(patch.lessons ?? {}) }
    }
    writeJson('progress.json', next)
    return next
  })
}
