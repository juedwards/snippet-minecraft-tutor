import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { BrowserWindow, app, clipboard, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import icon from '../../build/icon.png?asset'
import { registerOllamaHandlers } from './ollama'
import { registerStoreHandlers } from './store'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'Snippet',
    backgroundColor: '#f1f5f9',
    // macOS takes its icon from the bundle; Windows and Linux need it here.
    ...(process.platform === 'darwin' ? {} : { icon }),
    // A standard OS title bar. The inset/hidden style on macOS left users with
    // almost nothing visible to grab when dragging the window around.
    titleBarStyle: 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())

  if (is.dev) {
    // Surface renderer errors in the terminal running `npm run dev`.
    mainWindow.webContents.on('console-message', (_e, level, message, line, source) => {
      if (level >= 2) console.error(`[renderer] ${source}:${line} ${message}`)
    })
    mainWindow.webContents.on('render-process-gone', (_e, details) =>
      console.error('[renderer] gone:', details.reason)
    )
  }

  // Keep the app itself in-app; send real links to the user's browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('net.snippet.tutor')

  // A packaged macOS app takes its dock icon from the bundle, but `npm run dev`
  // would otherwise show the generic Electron icon.
  if (is.dev && process.platform === 'darwin') app.dock?.setIcon(icon)
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  registerOllamaHandlers(() => mainWindow)
  registerStoreHandlers()
  ipcMain.handle('clipboard:write', (_e, text: string) => clipboard.writeText(text))

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
