import type { SnippetApi } from './index'

declare global {
  interface Window {
    snippet: SnippetApi
  }
}

export {}
