import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('nexus', {
  appVersion: '0.2.0',
  platform: process.platform
})

export type NexusBridge = {
  appVersion: string
  platform: string
}