import type { RiotLiveGame, RiotProfile } from '../../main/riot-api'

declare global {
  interface Window {
    nexus: {
      appVersion: string
      platform: string
      getRiotKeyStatus: () => Promise<{ configured: boolean; encryptionAvailable: boolean }>
      saveRiotKey: (key: string) => Promise<{ configured: boolean }>
      clearRiotKey: () => Promise<{ configured: boolean }>
      connectRiot: (input: { riotId: string; region: string }) => Promise<RiotProfile>
      refreshLiveGame: (input: { puuid: string; region: string }) => Promise<RiotLiveGame | null>
      openOverlay: (input: { championId: string; language: string; role: string; patch: string }) => Promise<{ opened: boolean }>
      closeOverlay: () => Promise<{ closed: boolean }>
    }
  }
}

export {}
