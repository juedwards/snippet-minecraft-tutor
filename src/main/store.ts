import { app, ipcMain } from 'electron'
import type { Progress, Snippet } from '../shared/types'
import { deleteSnippet, getProgress, listSnippets, saveSnippet, setProgress } from './snippetStore'

/** Where a pupil's saved work lives, inside their own user profile. */
function dataDir(): string {
  return app.getPath('userData')
}

export function registerStoreHandlers(): void {
  ipcMain.handle('snippets:list', (): Snippet[] => listSnippets(dataDir()))

  ipcMain.handle('snippets:save', (_e, title: string, code: string, id?: string): Snippet =>
    saveSnippet(dataDir(), title, code, id)
  )

  ipcMain.handle('snippets:delete', (_e, id: string): void => deleteSnippet(dataDir(), id))

  ipcMain.handle('progress:get', (): Progress => getProgress(dataDir()))

  ipcMain.handle('progress:set', (_e, patch: Partial<Progress>): Progress =>
    setProgress(dataDir(), patch)
  )
}
