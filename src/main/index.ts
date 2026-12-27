import { app, BrowserWindow, ipcMain, screen, shell } from 'electron'
import { join } from 'node:path'
import { detectGameState, type NexusGameState } from './game-client'
import { getChampionAnalysis, getLaneMeta } from './meta-provider'

let mainWindow: BrowserWindow | null = null
let gameOverlayWindow: BrowserWindow | null = null
let latestGameState: NexusGameState = {
  clientRunning: false, connected: false, phase: 'NotDetected',
  myChampionId: 0, myRole: '', enemyChampionId: null,
  myTeam: [], enemyTeam: [], gameTimeSeconds: null,
  cs: null, csPerMinute: null, updatedAt: Date.now()
}
let polling = false

function broadcastGameState(state: NexusGameState): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send('game:state', state)
  }
}

async function pollGameState(): Promise<void> {
  if (polling || app.isQuitting) return
  polling = true
  try {
    const next = await detectGameState(latestGameState)
    latestGameState = next
    broadcastGameState(next)
  } catch {
    // The local game client may start/stop between polls.
  } finally {
    polling = false
  }
}

function openGameOverlay(input: { language?: unknown; region?: unknown }): { opened: boolean } {
  const language = ['pl', 'en', 'cs', 'de'].includes(String(input?.language)) ? String(input.language) : 'pl'
  const region = ['EUNE', 'EUW', 'NA', 'KR', 'BR', 'JP', 'OCE'].includes(String(input?.region)) ? String(input.region) : 'EUNE'

  if (gameOverlayWindow && !gameOverlayWindow.isDestroyed()) {
    gameOverlayWindow.showInactive()
    gameOverlayWindow.webContents.send('game:state', latestGameState)
    return { opened: true }
  }

  const area = screen.getPrimaryDisplay().workArea
  const width = 410
  const height = 560
  gameOverlayWindow = new BrowserWindow({
    x: area.x + area.width - width - 18,
    y: area.y + 55,
    width, height,
    minWidth: 350, minHeight: 420,
    maxWidth: 560, maxHeight: Math.max(480, area.height - 30),
    title: 'NEXUS Game Overlay',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    movable: true,
    minimizable: false,
    maximizable: false,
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
  gameOverlayWindow.setAlwaysOnTop(true, 'screen-saver')
  gameOverlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  gameOverlayWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  gameOverlayWindow.on('closed', () => { gameOverlayWindow = null })

  const query = { overlay: 'game', language, region }
  if (process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
    void gameOverlayWindow.loadURL(url.toString())
  } else {
    void gameOverlayWindow.loadFile(join(__dirname, '../renderer/index.html'), { query })
  }
  gameOverlayWindow.once('ready-to-show', () => {
    gameOverlayWindow?.showInactive()
    gameOverlayWindow?.webContents.send('game:state', latestGameState)
  })
  return { opened: true }
}

ipcMain.handle('game:get-state', () => latestGameState)
ipcMain.handle('overlay:open-game', (_event, input: { language?: unknown; region?: unknown }) => openGameOverlay(input ?? {}))
ipcMain.handle('overlay:close', () => {
  if (gameOverlayWindow && !gameOverlayWindow.isDestroyed()) gameOverlayWindow.close()
  gameOverlayWindow = null
  return { closed: true }
})
ipcMain.handle('meta:lane', async (_event, input: { lane?: unknown; region?: unknown; patch?: unknown }) => {
  const lane = typeof input?.lane === 'string' && ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].includes(input.lane) ? input.lane : 'MID'
  const region = typeof input?.region === 'string' && ['EUNE', 'EUW', 'NA', 'KR', 'BR', 'JP', 'OCE'].includes(input.region) ? input.region : 'EUNE'
  const patch = typeof input?.patch === 'string' && /^\d+\.\d+(\.\d+)?$/.test(input.patch) ? input.patch : undefined
  return getLaneMeta({ lane, region, patch })
})
ipcMain.handle('meta:champion-analysis', async (_event, input: { champion?: unknown; lane?: unknown; region?: unknown; patch?: unknown; enemy?: unknown }) => {
  const champion = typeof input?.champion === 'string' ? input.champion.trim().slice(0, 64) : ''
  const enemy = typeof input?.enemy === 'string' ? input.enemy.trim().slice(0, 64) : undefined
  if (!champion) throw new Error('META_CHAMPION_REQUIRED')
  const lane = typeof input?.lane === 'string' && ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].includes(input.lane) ? input.lane : 'MID'
  const region = typeof input?.region === 'string' && ['EUNE', 'EUW', 'NA', 'KR', 'BR', 'JP', 'OCE'].includes(input.region) ? input.region : 'EUNE'
  const patch = typeof input?.patch === 'string' && /^\d+\.\d+(\.\d+)?$/.test(input.patch) ? input.patch : undefined
  return getChampionAnalysis({ champion, enemy, lane, region, patch })
})

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#101018',
    title: 'NEXUS',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#101018', symbolColor: '#f4f4f5', height: 38 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.on('closed', () => { mainWindow = null })
  if (process.env.ELECTRON_RENDERER_URL) void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
}

app.whenReady().then(() => {
  createWindow()
  void pollGameState()
  setInterval(() => { void pollGameState() }, 2000)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
