import { contextBridge, ipcRenderer } from 'electron'
import type { NexusGameState } from '../main/game-client'
import type { MetaChampion, ChampionAnalysis } from '../main/meta-provider'

type Lane = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT'

const bridge = {
  appVersion: '0.4.0',
  platform: process.platform,
  getGameState: (): Promise<NexusGameState> => ipcRenderer.invoke('game:get-state'),
  onGameState: (callback: (state: NexusGameState) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: NexusGameState) => callback(state)
    ipcRenderer.on('game:state', listener)
    return () => ipcRenderer.removeListener('game:state', listener)
  },
  getLaneMeta: (input: { lane: Lane; region: string; patch?: string }): Promise<MetaChampion[]> =>
    ipcRenderer.invoke('meta:lane', input),
  getChampionAnalysis: (input: { champion: string; lane: Lane; region: string; patch?: string; enemy?: string }): Promise<ChampionAnalysis> =>
    ipcRenderer.invoke('meta:champion-analysis', input),
  openGameOverlay: (input: { language: string; region: string }): Promise<{ opened: boolean }> =>
    ipcRenderer.invoke('overlay:open-game', input),
  closeOverlay: (): Promise<{ closed: boolean }> => ipcRenderer.invoke('overlay:close')
}

contextBridge.exposeInMainWorld('nexus', bridge)

export type NexusBridge = typeof bridge
