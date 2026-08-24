import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

// Live tests hit a real Ollama on this machine. Kept out of the default suite
// so `npm test` stays fast and works offline.
export default defineConfig({
  resolve: { alias: { '@': resolve(__dirname, 'src/renderer/src') } },
  test: { environment: 'node', include: ['src/**/*.live.ts'], testTimeout: 240000 }
})
