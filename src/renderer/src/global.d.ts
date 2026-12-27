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
    }
  }
}

export {}
