import { ipcMain, type BrowserWindow } from 'electron'
import type { ChatEvent, ChatRequest, OllamaModel, OllamaStatus } from '../shared/types'

const HOST = process.env.OLLAMA_HOST?.replace(/\/$/, '') || 'http://127.0.0.1:11434'

/** In-flight requests, so the Stop button can cancel one. */
const inFlight = new Map<string, AbortController>()

interface TagsResponse {
  models?: Array<{
    name: string
    size?: number
    details?: { family?: string; parameter_size?: string }
    capabilities?: string[]
  }>
}

/**
 * Turns Ollama's parameter label into a number of billions: "20.9B" -> 20.9,
 * "999.89M" -> 0.99989. Falls back to a rough estimate from the file size when
 * the label is missing (4-bit quants land near 0.6 GB per billion parameters).
 */
function parseParameterCount(label: string | undefined, sizeBytes: number | undefined): number {
  const match = label ? /^([\d.]+)\s*([BM])$/i.exec(label.trim()) : null
  if (match) {
    const value = Number.parseFloat(match[1])
    if (Number.isFinite(value)) return match[2].toUpperCase() === 'M' ? value / 1000 : value
  }
  if (sizeBytes && sizeBytes > 0) return sizeBytes / 1e9 / 0.6
  return 0
}

async function listModels(): Promise<OllamaStatus> {
  try {
    const res = await fetch(`${HOST}/api/tags`, { signal: AbortSignal.timeout(5000) })
    if (!res.ok) {
      return { reachable: false, models: [], error: `Ollama replied with ${res.status}.` }
    }
    const data = (await res.json()) as TagsResponse
    const models: OllamaModel[] = (data.models ?? []).map((m) => ({
      name: m.name,
      size: m.size ?? 0,
      parameterSize: m.details?.parameter_size ?? '',
      parameterCount: parseParameterCount(m.details?.parameter_size, m.size),
      family: m.details?.family ?? '',
      supportsThinking: (m.capabilities ?? []).includes('thinking')
    }))
    models.sort((a, b) => a.name.localeCompare(b.name))
    return { reachable: true, models }
  } catch (err) {
    return {
      reachable: false,
      models: [],
      error: err instanceof Error ? err.message : String(err)
    }
  }
}

/**
 * Streams a chat completion from Ollama, forwarding each chunk to the renderer.
 *
 * Ollama returns newline-delimited JSON. Chunks can split mid-line, so we keep a
 * buffer and only parse complete lines.
 */
async function streamChat(win: BrowserWindow, req: ChatRequest): Promise<void> {
  const send = (event: ChatEvent): void => {
    if (!win.isDestroyed()) win.webContents.send('ollama:event', event)
  }

  const controller = new AbortController()
  inFlight.set(req.requestId, controller)

  try {
    const res = await fetch(`${HOST}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: req.model, messages: req.messages, stream: true }),
      signal: controller.signal
    })

    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '')
      send({
        requestId: req.requestId,
        type: 'error',
        message: `Ollama couldn't answer (${res.status}).`,
        hint: detail.includes('not found')
          ? `The model "${req.model}" isn't downloaded. Run:  ollama pull ${req.model}`
          : undefined
      })
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      let newline: number
      while ((newline = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (!line) continue

        let parsed: {
          message?: { content?: string; thinking?: string }
          done?: boolean
          error?: string
        }
        try {
          parsed = JSON.parse(line)
        } catch {
          continue // A partial or malformed line; skip it rather than fail the stream.
        }

        if (parsed.error) {
          send({ requestId: req.requestId, type: 'error', message: parsed.error })
          return
        }
        if (parsed.message?.thinking) {
          send({ requestId: req.requestId, type: 'thinking', text: parsed.message.thinking })
        }
        if (parsed.message?.content) {
          send({ requestId: req.requestId, type: 'content', text: parsed.message.content })
        }
      }
    }

    send({ requestId: req.requestId, type: 'done' })
  } catch (err) {
    if (controller.signal.aborted) {
      send({ requestId: req.requestId, type: 'done' })
      return
    }
    send({
      requestId: req.requestId,
      type: 'error',
      message: "I couldn't reach Ollama.",
      hint: 'Make sure Ollama is running, then try again.'
    })
  } finally {
    inFlight.delete(req.requestId)
  }
}

export function registerOllamaHandlers(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('ollama:status', () => listModels())

  ipcMain.handle('ollama:chat', async (_e, req: ChatRequest) => {
    const win = getWindow()
    if (!win) return
    await streamChat(win, req)
  })

  ipcMain.handle('ollama:abort', (_e, requestId: string) => {
    inFlight.get(requestId)?.abort()
    inFlight.delete(requestId)
  })
}
