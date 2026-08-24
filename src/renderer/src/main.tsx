import { loader } from '@monaco-editor/react'
// Import only what we need: the editor itself plus Python. The `monaco-editor`
// barrel would pull in ~90 language definitions and the TS/HTML/CSS/JSON
// language services, none of which this app uses.
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/editor/editor.all.js'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// Monaco's default loader pulls from a CDN. Snippet must work with no internet,
// so we hand it the bundled copy and its worker explicitly.
self.MonacoEnvironment = {
  getWorker(): Worker {
    return new editorWorker()
  }
}
loader.config({ monaco })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
