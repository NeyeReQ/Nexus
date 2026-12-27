import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { clearRiotKey, connectRiotAccount, getRiotKeyStatus, refreshRiotLiveGame, saveRiotKey } from './riot-api'
import { join } from 'node:path'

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

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b0b0d',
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