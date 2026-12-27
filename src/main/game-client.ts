import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import https from 'node:https'

const execFileAsync = promisify(execFile)
const localAgent = new https.Agent({ rejectUnauthorized: false, keepAlive: true })

export type GamePick = {
  cellId: number
  championId: number
  role: string
  isLocal: boolean
}

export type NexusGameState = {
  clientRunning: boolean
  connected: boolean
  phase: string
  myChampionId: number
  myRole: string
  enemyChampionId: number | null
  myTeam: GamePick[]
  enemyTeam: GamePick[]
  gameTimeSeconds: number | null
  cs: number | null
  csPerMinute: number | null
  updatedAt: number
  error?: string
}

type LcuConnection = { port: number; token: string }
type ChampSelectMember = { cellId?: number; championId?: number; championPickIntent?: number; assignedPosition?: string }
type ChampSelectSession = {
  localPlayerCellId?: number
  myTeam?: ChampSelectMember[]
  theirTeam?: ChampSelectMember[]
}
type ActivePlayer = { riotId?: string; summonerName?: string; championName?: string }
type PlayerScores = { creepScore?: number }
type GameStats = { gameTime?: number }

const emptyState = (phase = 'NotDetected', error?: string): NexusGameState => ({
  clientRunning: false,
  connected: false,
  phase,
  myChampionId: 0,
  myRole: '',
  enemyChampionId: null,
  myTeam: [],
  enemyTeam: [],
  gameTimeSeconds: null,
  cs: null,
  csPerMinute: null,
  updatedAt: Date.now(),
  ...(error ? { error } : {})
})

async function findLcuConnection(): Promise<LcuConnection | null> {
  if (process.platform !== 'win32') return null

  try {
    const script = '(Get-CimInstance Win32_Process -Filter "Name = ''LeagueClientUx.exe''" | Select-Object -First 1 -ExpandProperty CommandLine)'
    const { stdout } = await execFileAsync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command', script
    ], { timeout: 3500, windowsHide: true, maxBuffer: 32 * 1024 })

    const commandLine = String(stdout || '').trim()
    const port = commandLine.match(/--app-port=(?:["']([^"']+)["']|([^\s"]+))/i)
    const token = commandLine.match(/--remoting-auth-token=(?:["']([^"']+)["']|([^\s"]+))/i)
    const portValue = Number(port?.[1] ?? port?.[2])
    const tokenValue = token?.[1] ?? token?.[2]
    if (!Number.isInteger(portValue) || portValue < 1 || portValue > 65535 || !tokenValue) return null
    return { port: portValue, token: tokenValue }
  } catch {
    return null
  }
}

function localGet<T>(url: string, token?: string, timeoutMs = 1800): Promise<T> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (token) headers.Authorization = `Basic ${Buffer.from(`riot:${token}`).toString('base64')}`

    const request = https.get(url, { agent: localAgent, headers }, (response) => {
      const chunks: Buffer[] = []
      let size = 0
      response.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > 2 * 1024 * 1024) {
          request.destroy(new Error('LOCAL_RESPONSE_TOO_LARGE'))
          return
        }
        chunks.push(chunk)
      })
      response.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8')
        if ((response.statusCode ?? 500) < 200 || (response.statusCode ?? 500) >= 300) {
          reject(new Error(`LOCAL_HTTP_${response.statusCode ?? 0}`))
          return
        }
        try {
          resolve(JSON.parse(body) as T)
        } catch {
          reject(new Error('LOCAL_INVALID_JSON'))
        }
      })
    })

    request.setTimeout(timeoutMs, () => request.destroy(new Error('LOCAL_TIMEOUT')))
    request.on('error', reject)
  })
}

function normaliseRole(value?: string): string {
  const role = (value || '').trim().toLowerCase()
  if (role === 'top') return 'TOP'
  if (role === 'jungle') return 'JUNGLE'
  if (role === 'middle' || role === 'mid') return 'MID'
  if (role === 'bottom' || role === 'bot' || role === 'adc') return 'ADC'
  if (role === 'utility' || role === 'support' || role === 'sup') return 'SUPPORT'
  return ''
}

function toPicks(members: ChampSelectMember[] | undefined, localCellId: number, local: boolean): GamePick[] {
  return (members ?? [])
    .map((member) => ({
      cellId: Number(member.cellId ?? -1),
      championId: Number(member.championId || member.championPickIntent || 0),
      role: normaliseRole(member.assignedPosition),
      isLocal: local && Number(member.cellId) === localCellId
    }))
    .filter((member) => member.cellId >= 0)
    .sort((a, b) => a.cellId - b.cellId)
}

function findEnemyForRole(enemyTeam: GamePick[], role: string): number | null {
  if (!role) return enemyTeam.find((pick) => pick.championId > 0)?.championId ?? null
  return enemyTeam.find((pick) => pick.role === role && pick.championId > 0)?.championId
    ?? enemyTeam.find((pick) => pick.championId > 0)?.championId
    ?? null
}

async function readLivePlayerStats(): Promise<{ gameTimeSeconds: number | null; cs: number | null; csPerMinute: number | null }> {
  try {
    const active = await localGet<ActivePlayer>('https://127.0.0.1:2999/liveclientdata/activeplayer')
    const game = await localGet<GameStats>('https://127.0.0.1:2999/liveclientdata/gamestats')
    const riotId = active.riotId || active.summonerName || ''
    const scores = riotId
      ? await localGet<PlayerScores>(`https://127.0.0.1:2999/liveclientdata/playerscores?riotId=${encodeURIComponent(riotId)}`)
      : null
    const gameTimeSeconds = Number.isFinite(game.gameTime) ? Math.max(0, Number(game.gameTime)) : null
    const cs = scores && Number.isFinite(scores.creepScore) ? Math.max(0, Number(scores.creepScore)) : null
    const csPerMinute = cs !== null && gameTimeSeconds !== null && gameTimeSeconds > 0
      ? cs / (gameTimeSeconds / 60)
      : null
    return { gameTimeSeconds, cs, csPerMinute }
  } catch {
    return { gameTimeSeconds: null, cs: null, csPerMinute: null }
  }
}

export async function detectGameState(previous?: NexusGameState | null): Promise<NexusGameState> {
  const connection = await findLcuConnection()
  if (!connection) return emptyState()

  const base = `https://127.0.0.1:${connection.port}`
  try {
    const phase = await localGet<string>(`${base}/lol-gameflow/v1/gameflow-phase`, connection.token)
    let myTeam: GamePick[] = []
    let enemyTeam: GamePick[] = []
    let myChampionId = 0
    let myRole = ''
    let enemyChampionId: number | null = null

    if (phase === 'ChampSelect') {
      const session = await localGet<ChampSelectSession>(`${base}/lol-champ-select/v1/session`, connection.token)
      const localCellId = Number(session.localPlayerCellId ?? -1)
      myTeam = toPicks(session.myTeam, localCellId, true)
      enemyTeam = toPicks(session.theirTeam, -1, false)
      const localPick = myTeam.find((pick) => pick.isLocal)
      myChampionId = localPick?.championId ?? 0
      myRole = localPick?.role ?? ''
      enemyChampionId = findEnemyForRole(enemyTeam, myRole)
    } else if (phase === 'InProgress') {
      const liveStats = await readLivePlayerStats()
      const cachedDraft = previous && ['ChampSelect', 'GameStart', 'InProgress'].includes(previous.phase)
        ? previous
        : null
      return {
        clientRunning: true,
        connected: true,
        phase,
        myChampionId: cachedDraft?.myChampionId ?? 0,
        myRole: cachedDraft?.myRole ?? '',
        enemyChampionId: cachedDraft?.enemyChampionId ?? null,
        myTeam: cachedDraft?.myTeam ?? [],
        enemyTeam: cachedDraft?.enemyTeam ?? [],
        ...liveStats,
        updatedAt: Date.now()
      }
    } else if (previous && ['ChampSelect', 'GameStart'].includes(previous.phase) && ['GameStart', 'WaitingForStats'].includes(phase)) {
      myTeam = previous.myTeam
      enemyTeam = previous.enemyTeam
      myChampionId = previous.myChampionId
      myRole = previous.myRole
      enemyChampionId = previous.enemyChampionId
    }

    return {
      clientRunning: true,
      connected: true,
      phase: typeof phase === 'string' ? phase : 'Unknown',
      myChampionId,
      myRole,
      enemyChampionId,
      myTeam,
      enemyTeam,
      gameTimeSeconds: null,
      cs: null,
      csPerMinute: null,
      updatedAt: Date.now()
    }
  } catch (error) {
    return {
      ...emptyState('ClientUnavailable', error instanceof Error ? error.message : 'LOCAL_CLIENT_ERROR'),
      clientRunning: true
    }
  }
}
