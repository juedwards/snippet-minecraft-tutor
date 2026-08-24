export interface OllamaModel {
  name: string
  size: number
  /** Raw label from Ollama, e.g. "20.9B" or "999.89M". */
  parameterSize: string
  /** Parameter count in billions, parsed from parameterSize. 0 when unknown. */
  parameterCount: number
  family: string
  supportsThinking: boolean
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatRequest {
  requestId: string
  model: string
  messages: ChatMessage[]
}

export type ChatEvent =
  | { requestId: string; type: 'content'; text: string }
  | { requestId: string; type: 'thinking'; text: string }
  | { requestId: string; type: 'done' }
  | { requestId: string; type: 'error'; message: string; hint?: string }

export interface Snippet {
  id: string
  title: string
  code: string
  createdAt: number
  updatedAt: number
}

export interface Progress {
  /** lesson id -> highest step index completed (0-based, -1 = not started) */
  lessons: Record<string, number>
  lastModel?: string
  lastCode?: string
  /** Editor font size in pixels. */
  editorFontSize?: number
}

export interface OllamaStatus {
  reachable: boolean
  models: OllamaModel[]
  error?: string
}
