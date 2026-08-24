import { contextBridge, ipcRenderer } from 'electron'
import type { ChatEvent, ChatRequest, OllamaStatus, Progress, Snippet } from '../shared/types'

/**
 * The renderer's only route to the outside world. Everything here is an
 * explicit, narrow call — no generic `invoke` escape hatch.
 */
const api = {
  ollama: {
    status: (): Promise<OllamaStatus> => ipcRenderer.invoke('ollama:status'),
    chat: (req: ChatRequest): Promise<void> => ipcRenderer.invoke('ollama:chat', req),
    abort: (requestId: string): Promise<void> => ipcRenderer.invoke('ollama:abort', requestId),
    onEvent: (handler: (event: ChatEvent) => void): (() => void) => {
      const listener = (_e: unknown, event: ChatEvent): void => handler(event)
      ipcRenderer.on('ollama:event', listener)
      return () => ipcRenderer.removeListener('ollama:event', listener)
    }
  },
  snippets: {
    list: (): Promise<Snippet[]> => ipcRenderer.invoke('snippets:list'),
    save: (title: string, code: string, id?: string): Promise<Snippet> =>
      ipcRenderer.invoke('snippets:save', title, code, id),
    remove: (id: string): Promise<void> => ipcRenderer.invoke('snippets:delete', id)
  },
  progress: {
    get: (): Promise<Progress> => ipcRenderer.invoke('progress:get'),
    set: (patch: Partial<Progress>): Promise<Progress> => ipcRenderer.invoke('progress:set', patch)
  },
  copyToClipboard: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text)
}

contextBridge.exposeInMainWorld('snippet', api)

export type SnippetApi = typeof api
