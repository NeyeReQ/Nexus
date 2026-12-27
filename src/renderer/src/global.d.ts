import type { NexusGameState } from '../../main/game-client'
import type { MetaChampion, ChampionAnalysis } from '../../main/meta-provider'

declare global {
  interface Window {
    nexus: {
      appVersion: string
      platform: string
      getGameState: () => Promise<NexusGameState>
      onGameState: (callback: (state: NexusGameState) => void) => () => void
      getLaneMeta: (input: { lane: 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT'; region: string; patch?: string }) => Promise<MetaChampion[]>
      getChampionAnalysis: (input: { champion: string; lane: 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT'; region: string; patch?: string; enemy?: string }) => Promise<ChampionAnalysis>
      openGameOverlay: (input: { language: string; region: string }) => Promise<{ opened: boolean }>
      closeOverlay: () => Promise<{ closed: boolean }>
    }
  }
}

export {}
