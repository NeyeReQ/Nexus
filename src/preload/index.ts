import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('nexus', {
  appVersion: '0.2.0',
  platform: process.platform,
  getRiotKeyStatus: () => ipcRenderer.invoke('riot:key-status'),
  saveRiotKey: (key: string) => ipcRenderer.invoke('riot:save-key', key),
  clearRiotKey: () => ipcRenderer.invoke('riot:clear-key'),
  connectRiot: (input: { riotId: string; region: string }) => ipcRenderer.invoke('riot:connect', input),
  refreshLiveGame: (input: { puuid: string; region: string }) => ipcRenderer.invoke('riot:refresh-live', input)
})

export type NexusBridge = {
  appVersion: string
  platform: string
  getRiotKeyStatus: () => Promise<{ configured: boolean; encryptionAvailable: boolean }>
  saveRiotKey: (key: string) => Promise<{ configured: boolean }>
  clearRiotKey: () => Promise<{ configured: boolean }>
  connectRiot: (input: { riotId: string; region: string }) => Promise<import('../main/riot-api').RiotProfile>
  refreshLiveGame: (input: { puuid: string; region: string }) => Promise<import('../main/riot-api').RiotLiveGame | null>
}
