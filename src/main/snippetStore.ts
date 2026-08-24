import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Progress, Snippet } from '../shared/types'

/**
 * Snippet and progress storage, kept free of any Electron import so it can be
 * tested directly. `store.ts` supplies the real userData directory and wires
 * these to IPC.
 */

export const DEFAULT_PROGRESS: Progress = {}

function pathFor(dir: string, file: string): string {
  return join(dir, file)
}

export function readJson<T>(dir: string, file: string, fallback: T): T {
  try {
    const parsed = JSON.parse(readFileSync(pathFor(dir, file), 'utf8')) as T
    return parsed ?? fallback
  } catch {
    // Missing or corrupted file: fall back rather than crash the app. A pupil
    // losing one setting is recoverable; a window that won't open is not.
    return fallback
  }
}

/** Writes via a temp file + rename so a crash can't leave a half-written file. */
export function writeJson(dir: string, file: string, value: unknown): void {
  mkdirSync(dir, { recursive: true })
  const target = pathFor(dir, file)
  const tmp = `${target}.tmp`
  try {
    writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
    renameSync(tmp, target)
  } catch (err) {
    try {
      unlinkSync(tmp)
    } catch {
      // The temp file may not exist; nothing to clean up.
    }
    throw err
  }
}

export function listSnippets(dir: string): Snippet[] {
  const all = readJson<Snippet[]>(dir, 'snippets.json', [])
  if (!Array.isArray(all)) return []
  return [...all].sort((a, b) => b.updatedAt - a.updatedAt)
}

/**
 * Saves a program. Passing the id of an already-saved snippet updates it in
 * place; otherwise a new one is created. Returns the stored snippet.
 */
export function saveSnippet(dir: string, title: string, code: string, id?: string): Snippet {
  const all = readJson<Snippet[]>(dir, 'snippets.json', [])
  const list = Array.isArray(all) ? all : []
  const now = Date.now()
  const existing = id ? list.find((s) => s.id === id) : undefined

  if (existing) {
    existing.title = title
    existing.code = code
    existing.updatedAt = now
    writeJson(dir, 'snippets.json', list)
    return existing
  }

  const snippet: Snippet = { id: randomUUID(), title, code, createdAt: now, updatedAt: now }
  list.push(snippet)
  writeJson(dir, 'snippets.json', list)
  return snippet
}

export function deleteSnippet(dir: string, id: string): void {
  const all = readJson<Snippet[]>(dir, 'snippets.json', [])
  const list = Array.isArray(all) ? all : []
  writeJson(
    dir,
    'snippets.json',
    list.filter((s) => s.id !== id)
  )
}

/**
 * Settings we still recognise. Anything else in progress.json is left over from
 * a removed feature (lesson progress, the old dark-mode theme) and is dropped
 * rather than carried forward on every subsequent write.
 */
const PROGRESS_KEYS = ['lastModel', 'lastCode', 'editorFontSize'] as const

function prune(stored: Partial<Progress> | null | undefined): Progress {
  const out: Progress = {}
  if (!stored || typeof stored !== 'object') return out
  for (const key of PROGRESS_KEYS) {
    const value = stored[key]
    if (value !== undefined) (out[key] as unknown) = value
  }
  return out
}

export function getProgress(dir: string): Progress {
  return prune(readJson<Progress>(dir, 'progress.json', DEFAULT_PROGRESS))
}

export function setProgress(dir: string, patch: Partial<Progress>): Progress {
  const current = getProgress(dir)
  const next: Progress = { ...current, ...patch }
  writeJson(dir, 'progress.json', next)
  return next
}
