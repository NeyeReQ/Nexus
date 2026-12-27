import { app, safeStorage } from 'electron'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export type RiotRegion = 'EUNE' | 'EUW' | 'NA' | 'KR' | 'BR' | 'JP' | 'OCE'

export type RiotRank = {
  queueType: string
  tier: string
  rank: string
  leaguePoints: number
  wins: number
  losses: number
}

export type RiotMatch = {
  matchId: string
  gameCreation: number
  gameDuration: number
  queueId: number
  championId: number
  win: boolean
  kills: number
  deaths: number
  assists: number
  teamPosition: string
  cs: number
  csPerMinute: number
  visionScore: number
}

export type RiotLiveGame = {
  gameId: number
  gameStartTime: number
  gameLength: number
  gameMode: string
  gameType: string
  participants: Array<{ puuid: string; championId: number; teamId: number; profileIconId: number }>
}

export type RiotProfile = {
  riotId: string
  puuid: string
  summonerLevel: number
  profileIconId: number
  ranks: RiotRank[]
  matches: RiotMatch[]
  liveGame: RiotLiveGame | null
}

const platformRoutes: Record<RiotRegion, string> = {
  EUNE: 'eun1', EUW: 'euw1', NA: 'na1', KR: 'kr', BR: 'br1', JP: 'jp1', OCE: 'oc1'
}
const regionalRoutes: Record<RiotRegion, string> = {
  EUNE: 'europe', EUW: 'europe', NA: 'americas', BR: 'americas',
  KR: 'asia', JP: 'asia', OCE: 'sea'
}

function keyFile(): string {
  return join(app.getPath('userData'), 'riot-api-key.bin')
}

async function readApiKey(): Promise<string | null> {
  if (!safeStorage.isEncryptionAvailable()) return null
  try {
    const encrypted = await readFile(keyFile())
    return safeStorage.decryptString(encrypted)
  } catch {
    return null
  }
}

export async function getRiotKeyStatus(): Promise<{ configured: boolean; encryptionAvailable: boolean }> {
  return {
    configured: Boolean(await readApiKey()),
    encryptionAvailable: safeStorage.isEncryptionAvailable()
  }
}

export async function saveRiotKey(key: string): Promise<{ configured: boolean }> {
  const clean = key.trim()
  if (!clean.startsWith('RGAPI-')) throw new Error('RIOT_INVALID_KEY_FORMAT')
  if (!safeStorage.isEncryptionAvailable()) throw new Error('RIOT_ENCRYPTION_UNAVAILABLE')
  const directory = app.getPath('userData')
  await mkdir(directory, { recursive: true })
  await writeFile(keyFile(), safeStorage.encryptString(clean))
  return { configured: true }
}

export async function clearRiotKey(): Promise<{ configured: boolean }> {
  await rm(keyFile(), { force: true })
  return { configured: false }
}

async function fetchLiveGameWithKey(key: string, region: RiotRegion, puuid: string): Promise<RiotLiveGame | null> {
  const cleanPuuid = puuid.trim()
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(cleanPuuid)) throw new Error('RIOT_INVALID_PUUID')
  const platformHost = platformRoutes[region]
  try {
    return await riotGet<RiotLiveGame>(
      `https://${platformHost}.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(cleanPuuid)}`, key
    )
  } catch (error) {
    if (error instanceof Error && error.message === 'RIOT_NOT_FOUND') return null
    throw error
  }
}

export async function refreshRiotLiveGame(input: { puuid: string; region: string }): Promise<RiotLiveGame | null> {
  const key = await readApiKey()
  if (!key) throw new Error('RIOT_KEY_MISSING')
  const region = (input.region in platformRoutes ? input.region : 'EUNE') as RiotRegion
  return fetchLiveGameWithKey(key, region, input.puuid)
}

async function riotGet<T>(url: string, key: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      headers: { 'X-Riot-Token': key, Accept: 'application/json' }
    })
  } catch {
    throw new Error('RIOT_NETWORK_ERROR')
  }
  if (response.status === 401 || response.status === 403) throw new Error('RIOT_KEY_REJECTED')
  if (response.status === 404) throw new Error('RIOT_NOT_FOUND')
  if (response.status === 429) throw new Error('RIOT_RATE_LIMIT')
  if (!response.ok) throw new Error('RIOT_API_ERROR')
  return await response.json() as T
}

type AccountDto = { puuid: string; gameName?: string; tagLine?: string }
type SummonerDto = { puuid: string; profileIconId: number; summonerLevel: number }
type MatchDto = {
  metadata: { matchId: string }
  info: {
    gameCreation: number; gameDuration: number; queueId: number
    participants: Array<{
      puuid: string; championId: number; win: boolean
      kills: number; deaths: number; assists: number; teamPosition?: string
      totalMinionsKilled?: number; neutralMinionsKilled?: number; visionScore?: number
    }>
  }
}

type SpectatorDto = {
  gameId: number
  gameStartTime: number
  gameLength: number
  gameMode: string
  gameType: string
  participants: Array<{
    puuid: string
    championId: number
    teamId: number
    profileIconId: number
  }>
}

export async function connectRiotAccount(input: { riotId: string; region: string }): Promise<RiotProfile> {
  const key = await readApiKey()
  if (!key) throw new Error('RIOT_KEY_MISSING')

  const region = (input.region in platformRoutes ? input.region : 'EUNE') as RiotRegion
  const separator = input.riotId.lastIndexOf('#')
  const gameName = input.riotId.slice(0, separator).trim()
  const tagLine = input.riotId.slice(separator + 1).trim()
  if (separator <= 0 || !gameName || !tagLine) throw new Error('RIOT_INVALID_ID')

  const regionalHost = regionalRoutes[region]
  const platformHost = platformRoutes[region]
  const accountUrl = `https://${regionalHost}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`

  let account: AccountDto
  try {
    account = await riotGet<AccountDto>(accountUrl, key)
  } catch (error) {
    if (error instanceof Error && error.message === 'RIOT_NOT_FOUND') throw new Error('RIOT_ACCOUNT_NOT_FOUND')
    throw error
  }

  const summonerUrl = `https://${platformHost}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(account.puuid)}`
  let summoner: SummonerDto
  try {
    summoner = await riotGet<SummonerDto>(summonerUrl, key)
  } catch (error) {
    if (error instanceof Error && error.message === 'RIOT_NOT_FOUND') throw new Error('RIOT_SUMMONER_NOT_FOUND')
    throw error
  }

  let ranks: RiotRank[] = []
  try {
    const leagueUrl = `https://${platformHost}.api.riotgames.com/lol/league/v4/entries/by-puuid/${encodeURIComponent(account.puuid)}`
    ranks = await riotGet<RiotRank[]>(leagueUrl, key)
  } catch (error) {
    if (!(error instanceof Error && error.message === 'RIOT_NOT_FOUND')) throw error
  }

  const matchesUrl = `https://${regionalHost}.api.riotgames.com/lol/match/v5/matches/by-puuid/${encodeURIComponent(account.puuid)}/ids?start=0&count=20`
  let matchIds: string[] = []
  try {
    matchIds = await riotGet<string[]>(matchesUrl, key)
  } catch (error) {
    if (!(error instanceof Error && error.message === 'RIOT_NOT_FOUND')) throw error
  }

  const matches: RiotMatch[] = []
  for (let index = 0; index < matchIds.length; index += 4) {
    const batch = matchIds.slice(index, index + 4)
    const batchResults = await Promise.all(batch.map(async (matchId) => {
      try {
        const match = await riotGet<MatchDto>(
          `https://${regionalHost}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(matchId)}`, key
        )
        const participant = match.info.participants.find((player) => player.puuid === account.puuid)
        if (!participant) return null
        return {
          matchId: match.metadata.matchId,
          gameCreation: match.info.gameCreation,
          gameDuration: match.info.gameDuration,
          queueId: match.info.queueId,
          championId: participant.championId,
          win: participant.win,
          kills: participant.kills,
          deaths: participant.deaths,
          assists: participant.assists,
          teamPosition: participant.teamPosition || '',
          cs: (participant.totalMinionsKilled ?? 0) + (participant.neutralMinionsKilled ?? 0),
          csPerMinute: match.info.gameDuration > 0
            ? ((participant.totalMinionsKilled ?? 0) + (participant.neutralMinionsKilled ?? 0)) / (match.info.gameDuration / 60)
            : 0,
          visionScore: participant.visionScore ?? 0
        } satisfies RiotMatch
      } catch (error) {
        if (error instanceof Error && error.message === 'RIOT_RATE_LIMIT') throw error
        return null
      }
    }))
    matches.push(...batchResults.filter((match): match is RiotMatch => match !== null))
  }

  const liveGame = await fetchLiveGameWithKey(key, region, account.puuid)

  return {
    riotId: account.gameName && account.tagLine ? `${account.gameName}#${account.tagLine}` : input.riotId.trim(),
    puuid: account.puuid,
    summonerLevel: summoner.summonerLevel,
    profileIconId: summoner.profileIconId,
    ranks,
    matches: matches.sort((a, b) => b.gameCreation - a.gameCreation),
    liveGame
  }
}
