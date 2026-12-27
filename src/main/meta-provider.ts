import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { EventSource } from 'eventsource'

const MCP_URL = 'https://mcp-api.op.gg/mcp'
const MCP_CLIENT_VERSION = '0.4.0'

if (!('EventSource' in globalThis)) {
  Object.assign(globalThis, { EventSource })
}

export type MetaChampion = {
  name: string
  tier: string
  winRate: number | null
  pickRate: number | null
  banRate: number | null
  games: number | null
}

export type ChampionAnalysis = {
  champion: string
  position: string
  winRate: number | null
  pickRate: number | null
  banRate: number | null
  tier: string
  games: number | null
  buildItems: string[]
  runes: string[]
  matchupWinRate: number | null
  matchupGames: number | null
  matchupTip: string
  playStyle: string
  summary: string
  raw: unknown
}

type JsonRecord = Record<string, unknown>
type ToolDefinition = {
  name: string
  description?: string
  inputSchema?: {
    properties?: Record<string, { type?: string; enum?: unknown[]; default?: unknown }>
    required?: string[]
  }
}

let clientPromise: Promise<Client> | null = null
let toolsPromise: Promise<ToolDefinition[]> | null = null
const metaCache = new Map<string, { expiresAt: number; data: MetaChampion[] }>()
const analysisCache = new Map<string, { expiresAt: number; data: ChampionAnalysis }>()

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function getClient(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const client = new Client(
        { name: 'nexus', version: MCP_CLIENT_VERSION },
        { capabilities: {} }
      )
      const transport = new StreamableHTTPClientTransport(new URL(MCP_URL))
      await client.connect(transport)
      return client
    })().catch((error) => {
      clientPromise = null
      toolsPromise = null
      throw error
    })
  }
  return clientPromise
}

async function getTools(): Promise<ToolDefinition[]> {
  if (!toolsPromise) {
    toolsPromise = getClient().then(async (client) => {
      const result = await client.listTools()
      return result.tools as ToolDefinition[]
    }).catch((error) => {
      toolsPromise = null
      throw error
    })
  }
  return toolsPromise
}

function enumValue(definition: { enum?: unknown[] } | undefined, candidates: string[], fallback: string): string {
  const values = definition?.enum?.filter((item): item is string => typeof item === 'string') ?? []
  for (const candidate of candidates) {
    const found = values.find((value) => value.toLowerCase() === candidate.toLowerCase())
    if (found) return found
  }
  return values[0] ?? fallback
}

function toOpggChampionName(value: string): string {
  const words = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return words.join('_').toUpperCase()
}

function canonicalChampionKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function getOpggPosition(value: string): string {
  const role = value.toUpperCase()
  const positions: Record<string, string> = {
    TOP: 'top', JUNGLE: 'jungle', MID: 'mid', ADC: 'adc', SUPPORT: 'support'
  }
  return positions[role] ?? 'mid'
}

type MetaToolInput = {
  lane?: string
  region?: string
  rank?: string
  patch?: string
  champion?: string
  enemy?: string
  language?: string
  gameMode?: string
}

function buildArguments(tool: ToolDefinition, input: MetaToolInput): JsonRecord {
  const properties = tool.inputSchema?.properties ?? {}
  const required = new Set(tool.inputSchema?.required ?? [])
  const args: JsonRecord = {}
  const position = getOpggPosition(input.lane ?? 'MID')
  const champion = input.champion ? toOpggChampionName(input.champion) : ''
  const enemy = input.enemy ? toOpggChampionName(input.enemy) : ''
  const toolName = tool.name.toLowerCase()

  for (const [key, definition] of Object.entries(properties)) {
    const name = key.toLowerCase()

    if (name === 'desired_output_fields') {
      if (toolName === 'lol_list_lane_meta_champions') {
        args[key] = [
          `data.positions.${position}[].{ban_rate,champion,is_rip,kda,kill,pick_rate,play,rank,rank_prev,rank_prev_patch,role_rate,tier,win,win_rate}`
        ]
      } else if (toolName === 'lol_get_champion_analysis') {
        // OP.GG's champion-analysis tool returns a nested Python-repr payload;
        // its own examples request the full response with an empty field list.
        args[key] = []
      } else {
        args[key] = []
      }
    } else if (name === 'game_mode') {
      args[key] = enumValue(definition, ['RANKED', 'RANKED_SOLO_5x5', 'ranked_solo_5x5', 'RANKED_SOLO'], input.gameMode ?? 'RANKED')
    } else if (name === 'my_champion') {
      args[key] = champion
    } else if (name === 'opponent_champion') {
      args[key] = enemy
    } else if (name === 'champion' || name === 'champion_name') {
      args[key] = champion
    } else if (name === 'position' || name === 'my_position') {
      args[key] = enumValue(definition, [position], position)
    } else if (name === 'synergy_position') {
      args[key] = enumValue(definition, [enemy || 'support'], 'support')
    } else if (name === 'lang' || name === 'language' || name === 'locale') {
      args[key] = input.language ?? 'en_US'
    } else if (name === 'client_app') {
      args[key] = 'NEXUS/0.4.0'
    } else if (name === 'tier' && input.rank && input.rank.toLowerCase() !== 'all') {
      args[key] = input.rank.toLowerCase()
    } else if (name === 'region' || name === 'server' || name === 'platform') {
      // Champion meta endpoints currently do not expose region filters.
      if (input.region) args[key] = input.region.toLowerCase()
    } else if (/limit|count|per_page|pagesize|page_size/.test(name)) {
      args[key] = 50
    } else if (definition.default !== undefined) {
      args[key] = definition.default
    } else if (required.has(key)) {
      if (definition.enum?.length) args[key] = definition.enum[0]
      else if (definition.type === 'boolean') args[key] = false
      else if (definition.type === 'number' || definition.type === 'integer') args[key] = 0
      else if (definition.type === 'array') args[key] = []
      else if (definition.type === 'object') args[key] = {}
      else args[key] = ''
    }
  }
  return args
}

async function callOpggTool(names: string[], input: Parameters<typeof buildArguments>[1]): Promise<unknown> {
  const [client, tools] = await Promise.all([getClient(), getTools()])
  const tool = tools.find((candidate) => names.includes(candidate.name))
    ?? tools.find((candidate) => names.some((name) => candidate.name.toLowerCase().includes(name.toLowerCase())))
  if (!tool) throw new Error('OPGG_TOOL_NOT_AVAILABLE')
  const result = await client.callTool({
    name: tool.name,
    arguments: buildArguments(tool, input)
  })
  const contentBlocks = (result as unknown as { content?: unknown }).content
  const textBlocks = Array.isArray(contentBlocks)
    ? contentBlocks as Array<{ type?: unknown; text?: unknown }>
    : []
  const textParts = textBlocks
    .filter((item) => item.type === 'text')
    .map((item) => typeof item.text === 'string' ? item.text : '')
    .filter(Boolean)
  if (result.isError) {
    throw new Error(textParts.join(' ') || 'OPGG_PROVIDER_ERROR')
  }
  const structured = (result as unknown as { structuredContent?: unknown }).structuredContent
  if (structured !== undefined) return structured
  const texts = textParts
  if (texts.length === 1) {
    try { return JSON.parse(texts[0]) as unknown } catch { return texts[0] }
  }
  return texts.length ? texts : result
}

function getString(record: JsonRecord, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number') return String(value)
  }
  return null
}

function getNumber(record: JsonRecord, keys: string[]): number | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value.replace('%', '').replace(',', '.'))
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

function percent(value: number | null): number | null {
  if (value === null) return null
  return value >= 0 && value <= 1 ? value * 100 : value
}

function championName(value: JsonRecord): string | null {
  const direct = getString(value, ['championName', 'champion_name', 'name', 'displayName', 'display_name'])
  if (direct) return direct
  const nested = value.champion
  if (isRecord(nested)) return getString(nested, ['name', 'championName', 'champion_name'])
  return typeof nested === 'string' ? nested : null
}

function collectCandidateArrays(value: unknown, found: JsonRecord[][] = [], depth = 0): JsonRecord[][] {
  if (depth > 8 || value === null || typeof value !== 'object') return found
  if (Array.isArray(value)) {
    const records = value.filter(isRecord)
    if (records.length) found.push(records)
    for (const item of value.slice(0, 40)) collectCandidateArrays(item, found, depth + 1)
    return found
  }
  for (const item of Object.values(value as JsonRecord)) collectCandidateArrays(item, found, depth + 1)
  return found
}

function normaliseMetaChampion(value: JsonRecord): MetaChampion | null {
  const name = championName(value)
  if (!name) return null
  return {
    name,
    tier: getString(value, ['tier', 'rank', 'grade']) ?? '—',
    winRate: percent(getNumber(value, ['winRate', 'win_rate', 'winrate', 'win_rate_percent'])),
    pickRate: percent(getNumber(value, ['pickRate', 'pick_rate', 'pickrate', 'pick_rate_percent'])),
    banRate: percent(getNumber(value, ['banRate', 'ban_rate', 'banrate', 'ban_rate_percent'])),
    games: getNumber(value, ['games', 'gameCount', 'gamesCount', 'games_count', 'matchCount', 'match_count', 'play'])
  }
}

function extractMetaList(raw: unknown): MetaChampion[] {
  const arrays = collectCandidateArrays(raw)
  const best = arrays
    .map((list) => list.map(normaliseMetaChampion).filter((item): item is MetaChampion => Boolean(item)))
    .filter((list) => list.length > 0)
    .sort((a, b) => b.length - a.length)[0]
  return (best ?? []).slice(0, 50)
}

function findArrayByKey(value: unknown, key: string): JsonRecord[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findArrayByKey(item, key)
      if (found.length) return found
    }
    return []
  }
  if (!isRecord(value)) return []
  const direct = value[key]
  if (Array.isArray(direct)) return direct.filter(isRecord)
  for (const child of Object.values(value)) {
    const found = findArrayByKey(child, key)
    if (found.length) return found
  }
  return []
}

function findTextByKeys(value: unknown, keys: string[]): string {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findTextByKeys(item, keys)
      if (found) return found
    }
    return ''
  }
  if (!isRecord(value)) return ''
  const direct = getString(value, keys)
  if (direct) return direct
  for (const child of Object.values(value)) {
    const found = findTextByKeys(child, keys)
    if (found) return found
  }
  return ''
}

function extractMatchup(guide: unknown, enemy?: string): {
  winRate: number | null
  games: number | null
  tip: string
  playStyle: string
} {
  const enemyKey = enemy ? canonicalChampionKey(enemy) : ''
  const counters = findArrayByKey(guide, 'counters')
  const counter = counters.find((item) => {
    const name = getString(item, ['champion_name', 'championName', 'champion', 'name'])
    return Boolean(name && enemyKey && canonicalChampionKey(name) === enemyKey)
  })
  const games = counter ? getNumber(counter, ['play', 'games', 'game_count']) : null
  const wins = counter ? getNumber(counter, ['win', 'wins']) : null
  const winRate = games !== null && games > 0 && wins !== null
    ? percent(wins / games)
    : null
  return {
    winRate,
    games,
    tip: findTextByKeys(guide, ['opponent_champion_tip', 'opponentChampionTip', 'tip']),
    playStyle: findTextByKeys(guide, ['recommended_play_style', 'recommendedPlayStyle', 'play_style'])
  }
}

function extractNumberFromObjects(raw: unknown, keys: string[]): number | null {
  if (isRecord(raw)) {
    const direct = getNumber(raw, keys)
    if (direct !== null) return direct
    for (const value of Object.values(raw)) {
      const nested = extractNumberFromObjects(value, keys)
      if (nested !== null) return nested
    }
  } else if (Array.isArray(raw)) {
    for (const value of raw) {
      const nested = extractNumberFromObjects(value, keys)
      if (nested !== null) return nested
    }
  }
  return null
}

function extractStringList(raw: unknown, keys: string[]): string[] {
  if (!isRecord(raw)) {
    if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === 'string').slice(0, 8)
    return []
  }
  for (const key of keys) {
    const value = raw[key]
    if (Array.isArray(value)) {
      return value.slice(0, 8).map((item) => {
        if (typeof item === 'string') return item
        if (isRecord(item)) return getString(item, ['name', 'title', 'itemName', 'item_name']) ?? ''
        return ''
      }).filter(Boolean)
    }
  }
  for (const value of Object.values(raw)) {
    const nested = extractStringList(value, keys)
    if (nested.length) return nested
  }
  return []
}

function extractTier(raw: unknown): string {
  if (isRecord(raw)) {
    const direct = getString(raw, ['tier', 'rank', 'grade'])
    if (direct) return direct
    for (const value of Object.values(raw)) {
      const nested = extractTier(value)
      if (nested !== '—') return nested
    }
  } else if (Array.isArray(raw)) {
    for (const value of raw) {
      const nested = extractTier(value)
      if (nested !== '—') return nested
    }
  }
  return '—'
}

function extractSummary(raw: unknown): string {
  const text = JSON.stringify(raw)
  return text.length > 1600 ? text.slice(0, 1600) + '…' : text
}

export async function getLaneMeta(input: { lane: string; region?: string; patch?: string }): Promise<MetaChampion[]> {
  const lane = getOpggPosition(input.lane)
  const cacheKey = [lane, 'global', 'current'].join(':')
  const cached = metaCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const raw = await callOpggTool(
    ['lol_list_lane_meta_champions'],
    { lane, language: 'en_US' }
  )
  const data = extractMetaList(raw)
  if (!data.length) throw new Error('OPGG_META_FORMAT_UNKNOWN')
  metaCache.set(cacheKey, { data, expiresAt: Date.now() + 30 * 60 * 1000 })
  return data
}


function extractPythonPositionStats(raw: unknown, champion: string, lane: string): MetaChampion | null {
  if (typeof raw !== 'string') return null
  const position = getOpggPosition(lane).toUpperCase()
  const pattern = new RegExp(
    'Position\\("' + position + '",\\s*Stats\\(([\\d.]+),([\\d.]+),([\\d.]+),([\\d.]+),([\\d.]+),([\\d.]+),TierData\\((\\d+),(\\d+),(\\d+),(\\d+)\\)\\)'
  )
  const match = raw.match(pattern)
  if (!match) return null
  const [, play, winRate, pickRate, , banRate, , tier] = match
  return {
    name: champion,
    tier: tier ?? '—',
    winRate: percent(Number(winRate)),
    pickRate: percent(Number(pickRate)),
    banRate: percent(Number(banRate)),
    games: Number(play)
  }
}

export async function getChampionAnalysis(input: {
  champion: string
  lane: string
  region?: string
  patch?: string
  enemy?: string
}): Promise<ChampionAnalysis> {
  const cacheKey = [toOpggChampionName(input.champion), getOpggPosition(input.lane), input.enemy ? toOpggChampionName(input.enemy) : ''].join(':')
  const cached = analysisCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const [raw, laneMeta, guide] = await Promise.all([
    callOpggTool(
      ['lol_get_champion_analysis'],
      { champion: input.champion, lane: input.lane, language: 'en_US', gameMode: 'RANKED' }
    ).catch(() => null),
    getLaneMeta({ lane: input.lane }).catch(() => [] as MetaChampion[]),
    input.enemy
      ? callOpggTool(
          ['lol_get_lane_matchup_guide'],
          { champion: input.champion, enemy: input.enemy, lane: input.lane, language: 'en_US' }
        ).catch(() => null)
      : Promise.resolve(null)
  ])

  const championKey = canonicalChampionKey(input.champion)
  const championStats = laneMeta.find((item) => canonicalChampionKey(item.name) === championKey)
    ?? extractPythonPositionStats(raw, input.champion, input.lane)
  const matchup = extractMatchup(guide, input.enemy)
  if (!championStats && !raw && !guide) throw new Error('OPGG_CHAMPION_DATA_UNAVAILABLE')
  const buildItems = extractStringList(raw, ['ids_names', 'items', 'recommendedItems', 'recommended_items', 'coreItems', 'core_items'])
  const matchupParts = [matchup.tip, matchup.playStyle].filter(Boolean)

  const result: ChampionAnalysis = {
    champion: input.champion,
    position: input.lane,
    winRate: championStats?.winRate ?? null,
    pickRate: championStats?.pickRate ?? null,
    banRate: championStats?.banRate ?? null,
    tier: championStats?.tier ?? '—',
    games: championStats?.games ?? null,
    buildItems,
    runes: extractStringList(raw, ['runes', 'recommendedRunes', 'recommended_runes']),
    matchupWinRate: matchup.winRate,
    matchupGames: matchup.games,
    matchupTip: matchup.tip,
    playStyle: matchup.playStyle,
    summary: matchupParts.join(' · ') || '',
    raw: { championAnalysis: raw, matchupGuide: guide }
  }
  analysisCache.set(cacheKey, { data: result, expiresAt: Date.now() + 20 * 60 * 1000 })
  return result
}
