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

function buildArguments(
  tool: ToolDefinition,
  input: { lane?: string; region?: string; rank?: string; patch?: string; champion?: string; enemy?: string; language?: string }
): JsonRecord {
  const properties = tool.inputSchema?.properties ?? {}
  const required = new Set(tool.inputSchema?.required ?? [])
  const args: JsonRecord = {}
  const role = (input.lane ?? 'MID').toLowerCase()
  const region = (input.region ?? 'EUNE').toLowerCase()
  const roleAliases: Record<string, string[]> = {
    top: ['top'], jungle: ['jungle', 'jg'], mid: ['mid', 'middle'], adc: ['adc', 'bot', 'bottom'], support: ['support', 'sup', 'utility']
  }
  const roleCandidate = roleAliases[role] ?? [role]
  const regionAliases: Record<string, string[]> = {
    eune: ['eune', 'eun', 'europe north east'], euw: ['euw', 'europe west', 'europe'],
    na: ['na', 'na1', 'north america'], kr: ['kr', 'korea'], br: ['br', 'br1'], jp: ['jp', 'jp1'], oce: ['oce', 'oc1', 'sea']
  }
  const regionCandidate = regionAliases[region] ?? [region]
  for (const [key, definition] of Object.entries(properties)) {
    const name = key.toLowerCase()
    if (name.includes('desired_output_fields')) {
      args[key] = [
        'data.champions[].{name,position,tier,win_rate,pick_rate,ban_rate,games_count}',
        'data.champions[].{name,winRate,pickRate,banRate,tier,games}',
        'data.{champion,position,win_rate,pick_rate,ban_rate,tier,builds,runes,weak_counters}'
      ]
    } else if (/position|lane|role/.test(name)) {
      args[key] = enumValue(definition, roleCandidate, role)
    } else if (/region|server|platform/.test(name)) {
      args[key] = enumValue(definition, regionCandidate, region)
    } else if (/enemy|opponent|target/.test(name) && /champion|name/.test(name)) {
      args[key] = input.enemy ?? ''
    } else if (/champion|championname/.test(name)) {
      args[key] = input.champion ?? ''
    } else if (/rank|tier|elo/.test(name) && !name.includes('tier_list')) {
      args[key] = enumValue(definition, ['all', 'emerald_plus', 'emerald+', 'platinum_plus', 'platinum+'], input.rank ?? 'all')
    } else if (/patch|version/.test(name)) {
      args[key] = input.patch ?? ''
    } else if (/limit|count|per_page|pagesize|page_size/.test(name)) {
      args[key] = 50
    } else if (/lang|locale/.test(name)) {
      args[key] = input.language ?? 'en'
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
    games: getNumber(value, ['games', 'gameCount', 'gamesCount', 'games_count', 'matchCount', 'match_count'])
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

export async function getLaneMeta(input: { lane: string; region: string; patch?: string }): Promise<MetaChampion[]> {
  const cacheKey = [input.lane, input.region, input.patch ?? 'latest'].join(':')
  const cached = metaCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const raw = await callOpggTool(
    ['lol_list_lane_meta_champions', 'lol_list_champion_positions_data'],
    { lane: input.lane, region: input.region, patch: input.patch, rank: 'all', language: 'en' }
  )
  const data = extractMetaList(raw)
  if (!data.length) throw new Error('OPGG_META_FORMAT_UNKNOWN')
  metaCache.set(cacheKey, { data, expiresAt: Date.now() + 30 * 60 * 1000 })
  return data
}

export async function getChampionAnalysis(input: {
  champion: string
  lane: string
  region: string
  patch?: string
  enemy?: string
}): Promise<ChampionAnalysis> {
  const cacheKey = [input.champion, input.lane, input.region, input.enemy ?? '', input.patch ?? 'latest'].join(':')
  const cached = analysisCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const raw = await callOpggTool(
    input.enemy
      ? ['lol_get_lane_matchup_guide', 'lol_get_champion_analysis']
      : ['lol_get_champion_analysis'],
    {
      champion: input.champion,
      enemy: input.enemy,
      lane: input.lane,
      region: input.region,
      patch: input.patch,
      rank: 'all',
      language: 'en'
    }
  )

  const result: ChampionAnalysis = {
    champion: input.champion,
    position: input.lane,
    winRate: percent(extractNumberFromObjects(raw, ['winRate', 'win_rate', 'winrate'])),
    pickRate: percent(extractNumberFromObjects(raw, ['pickRate', 'pick_rate', 'pickrate'])),
    banRate: percent(extractNumberFromObjects(raw, ['banRate', 'ban_rate', 'banrate'])),
    tier: extractTier(raw),
    games: extractNumberFromObjects(raw, ['games', 'gamesCount', 'games_count', 'matchCount', 'match_count']),
    buildItems: extractStringList(raw, ['items', 'recommendedItems', 'recommended_items', 'coreItems', 'core_items']),
    runes: extractStringList(raw, ['runes', 'recommendedRunes', 'recommended_runes']),
    summary: extractSummary(raw),
    raw
  }
  analysisCache.set(cacheKey, { data: result, expiresAt: Date.now() + 20 * 60 * 1000 })
  return result
}
