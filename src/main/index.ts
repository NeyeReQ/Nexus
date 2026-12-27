import { app, BrowserWindow, ipcMain, screen, shell } from 'electron'
import { clearRiotKey, connectRiotAccount, getRiotKeyStatus, refreshRiotLiveGame, saveRiotKey } from './riot-api'
import { join } from 'node:path'

let overlayWindow: BrowserWindow | null = null

ipcMain.handle('riot:key-status', () => getRiotKeyStatus())
ipcMain.handle('riot:save-key', (_event, key: unknown) => {
  if (typeof key !== 'string') throw new Error('RIOT_INVALID_KEY_FORMAT')
  return saveRiotKey(key)
})
ipcMain.handle('riot:clear-key', () => clearRiotKey())
ipcMain.handle('riot:refresh-live', (_event, input: { puuid?: unknown; region?: unknown }) => refreshRiotLiveGame({
  puuid: typeof input?.puuid === 'string' ? input.puuid : '',
  region: typeof input?.region === 'string' ? input.region : 'EUNE'
}))
ipcMain.handle('riot:connect', (_event, input: { riotId?: unknown; region?: unknown }) => connectRiotAccount({
  riotId: typeof input?.riotId === 'string' ? input.riotId : '',
  region: typeof input?.region === 'string' ? input.region : 'EUNE'
}))

ipcMain.handle('overlay:open', (_event, input: { championId?: unknown; language?: unknown; role?: unknown; patch?: unknown }) => {
  const championId = typeof input?.championId === 'string' && /^[A-Za-z0-9]+$/.test(input.championId) ? input.championId : 'Ahri'
  const language = input?.language === 'en' || input?.language === 'cs' || input?.language === 'de' ? input.language : 'pl'
  const role = typeof input?.role === 'string' && ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].includes(input.role) ? input.role : 'MID'
  const patch = typeof input?.patch === 'string' && /^\d+\.\d+\.\d+$/.test(input.patch) ? input.patch : ''
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.close()
    overlayWindow = null
  }
  const workArea = screen.getPrimaryDisplay().workArea
  const width = 400
  const height = 690
  overlayWindow = new BrowserWindow({
    x: workArea.x + workArea.width - width - 18,
    y: workArea.y + 64,
    width,
    height,
    minWidth: 350,
    minHeight: 500,
    maxWidth: 520,
    maxHeight: Math.max(580, workArea.height - 30),
    title: 'NEXUS Overlay',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    movable: true,
    minimizable: false,
    maximizable: false,
    closable: true,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  overlayWindow.setAlwaysOnTop(true, 'screen-saver')
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  overlayWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  overlayWindow.on('closed', () => { overlayWindow = null })
  const query = { overlay: '1', champion: championId, language, role, ...(patch ? { patch } : {}) }
  if (process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
    void overlayWindow.loadURL(url.toString())
  } else {
    void overlayWindow.loadFile(join(__dirname, '../renderer/index.html'), { query })
  }
  overlayWindow.once('ready-to-show', () => overlayWindow?.showInactive())
  return { opened: true }
})
ipcMain.handle('overlay:close', () => {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.close()
  overlayWindow = null
  return { closed: true }
})

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#101018',
    title: 'NEXUS',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#101018',
      symbolColor: '#f4f4f5',
      height: 38
    },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})