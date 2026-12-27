import { useEffect, useMemo, useState } from 'react'
import { Activity, BookOpen, Shield, Swords, X } from 'lucide-react'
import type { NexusGameState } from '../../main/game-client'
import type { ChampionAnalysis } from '../../main/meta-provider'

type Champion = { id: string; key: string; name: string; title: string }

const text = {
  pl: { live: 'GRA NA ŻYWO', draft: 'FAZA WYBORU', waiting: 'Oczekiwanie na wybory bohaterów…', detected: 'Wykryto klienta League of Legends', noClient: 'Uruchom League of Legends, aby NEXUS wykrył mecz.', matchup: 'TWÓJ MATCHUP', builds: 'BUILD I STATYSTYKI', win: 'Win rate', pick: 'Pick rate', tier: 'Tier', items: 'Przykładowe przedmioty', source: 'Dane statystyczne: OP.GG', unavailable: 'Statystyki są chwilowo niedostępne.', close: 'Zamknij overlay', blue: 'TWOJA DRUŻYNA', red: 'DRUŻYNA PRZECIWNA', cs: 'CS', csm: 'CS / min', lane: 'Aleja' },
  en: { live: 'LIVE GAME', draft: 'CHAMPION SELECT', waiting: 'Waiting for champion picks…', detected: 'League of Legends client detected', noClient: 'Start League of Legends so NEXUS can detect your game.', matchup: 'YOUR MATCHUP', builds: 'BUILD & STATS', win: 'Win rate', pick: 'Pick rate', tier: 'Tier', items: 'Example items', source: 'Stats source: OP.GG', unavailable: 'Stats are temporarily unavailable.', close: 'Close overlay', blue: 'YOUR TEAM', red: 'OPPOSING TEAM', cs: 'CS', csm: 'CS / min', lane: 'Lane' },
  cs: { live: 'HRAJE SE', draft: 'VÝBĚR ŠAMPIONŮ', waiting: 'Čekám na výběr šampionů…', detected: 'Klient League of Legends nalezen', noClient: 'Spusť League of Legends, aby NEXUS našel zápas.', matchup: 'TVŮJ MATCHUP', builds: 'BUILD A STATISTIKY', win: 'Win rate', pick: 'Pick rate', tier: 'Tier', items: 'Příklad předmětů', source: 'Zdroj statistik: OP.GG', unavailable: 'Statistiky jsou dočasně nedostupné.', close: 'Zavřít overlay', blue: 'TVŮJ TÝM', red: 'PROTĚJŠÍ TÝM', cs: 'CS', csm: 'CS / min', lane: 'Linka' },
  de: { live: 'LIVE-SPIEL', draft: 'CHAMPION-AUSWAHL', waiting: 'Warte auf Champion-Auswahl…', detected: 'League-of-Legends-Client erkannt', noClient: 'Starte League of Legends, damit NEXUS das Spiel erkennt.', matchup: 'DEIN MATCHUP', builds: 'BUILDS & STATISTIKEN', win: 'Siegesrate', pick: 'Pick-Rate', tier: 'Tier', items: 'Beispielgegenstände', source: 'Datenquelle: OP.GG', unavailable: 'Statistiken sind vorübergehend nicht verfügbar.', close: 'Overlay schließen', blue: 'DEIN TEAM', red: 'GEGNERISCHES TEAM', cs: 'CS', csm: 'CS / Min', lane: 'Lane' }
} as const

type Language = keyof typeof text
function roleLabel(role: string, language: Language): string {
  const values: Record<string, Record<Language, string>> = {
    TOP: { pl: 'TOP', en: 'TOP', cs: 'TOP', de: 'TOP' },
    JUNGLE: { pl: 'JUNGLE', en: 'JUNGLE', cs: 'DŽUNGLE', de: 'JUNGLE' },
    MID: { pl: 'MID', en: 'MID', cs: 'MID', de: 'MITTE' },
    ADC: { pl: 'ADC', en: 'ADC', cs: 'ADC', de: 'ADC' },
    SUPPORT: { pl: 'SUPPORT', en: 'SUPPORT', cs: 'PODPORA', de: 'SUPPORT' }
  }
  return values[role]?.[language] ?? role
}

export default function LiveOverlayApp() {
  const params = new URLSearchParams(window.location.search)
  const language = (['pl', 'en', 'cs', 'de'].includes(params.get('language') ?? '') ? params.get('language') : 'pl') as Language
  const region = params.get('region') || 'EUNE'
  const t = text[language]
  const [game, setGame] = useState<NexusGameState | null>(null)
  const [champions, setChampions] = useState<Champion[]>([])
  const [patch, setPatch] = useState('')
  const [analysis, setAnalysis] = useState<ChampionAnalysis | null>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState(false)

  useEffect(() => {
    let cancelled = false
    const unsubscribe = window.nexus.onGameState((next) => setGame(next))
    void window.nexus.getGameState().then((next) => { if (!cancelled) setGame(next) }).catch(() => undefined)
    return () => { cancelled = true; unsubscribe() }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadChampions() {
      try {
        const versionResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
        if (!versionResponse.ok) throw new Error('version')
        const versions = await versionResponse.json() as string[]
        const currentPatch = versions[0]
        const dataResponse = await fetch(`https://ddragon.leagueoflegends.com/cdn/${currentPatch}/data/en_US/champion.json`)
        if (!dataResponse.ok) throw new Error('champions')
        const payload = await dataResponse.json() as { data: Record<string, Champion> }
        if (!cancelled) {
          setPatch(currentPatch)
          setChampions(Object.values(payload.data))
        }
      } catch {
        if (!cancelled) setChampions([])
      }
    }
    void loadChampions()
    return () => { cancelled = true }
  }, [])

  const byId = useMemo(() => new Map(champions.map((champion) => [Number(champion.key), champion])), [champions])
  const myChampion = game ? byId.get(game.myChampionId) : undefined
  const enemyChampion = game?.enemyChampionId ? byId.get(game.enemyChampionId) : undefined
  const role = game?.myRole || 'MID'

  useEffect(() => {
    let cancelled = false
    if (!myChampion || !enemyChampion) {
      setAnalysis(null)
      setAnalysisError(false)
      return
    }
    setAnalysisLoading(true)
    setAnalysisError(false)
    void window.nexus.getChampionAnalysis({
      champion: myChampion.name,
      enemy: enemyChampion.name,
      lane: (['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].includes(role) ? role : 'MID') as 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT',
      region,
      patch
    }).then((result) => {
      if (!cancelled) setAnalysis(result)
    }).catch(() => {
      if (!cancelled) { setAnalysis(null); setAnalysisError(true) }
    }).finally(() => { if (!cancelled) setAnalysisLoading(false) })
    return () => { cancelled = true }
  }, [myChampion?.name, enemyChampion?.name, role, region, patch])

  useEffect(() => {
    document.documentElement.classList.add('overlay-mode')
    document.body.classList.add('overlay-mode')
    document.getElementById('root')?.classList.add('overlay-mode')
    return () => {
      document.documentElement.classList.remove('overlay-mode')
      document.body.classList.remove('overlay-mode')
      document.getElementById('root')?.classList.remove('overlay-mode')
    }
  }, [])

  const championSlug = (myChampion?.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const rolePath = role.toLowerCase()
  const portrait = (championId: number) => {
    const champion = byId.get(championId)
    return champion && patch ? `https://ddragon.leagueoflegends.com/cdn/${patch}/img/champion/${champion.id}.png` : ''
  }
  const renderTeam = (team: NexusGameState['myTeam'], title: string, own: boolean) => (
    <section className={`live-overlay-team ${own ? 'ally' : 'enemy'}`}>
      <h3>{title}</h3>
      <div className="live-overlay-picks">
        {team.map((pick) => {
          const champion = byId.get(pick.championId)
          return <div className="live-overlay-pick" key={pick.cellId}>
            {champion ? <img src={portrait(pick.championId)} alt="" /> : <div className="live-overlay-empty"><Swords size={14} /></div>}
            <span>{champion?.name ?? (pick.championId ? '—' : '…')}</span>
            <small>{roleLabel(pick.role, language)}</small>
          </div>
        })}
      </div>
    </section>
  )

  const hasDraft = Boolean(game?.myTeam.length || game?.enemyTeam.length)
  const showStats = analysis?.winRate !== null && analysis?.winRate !== undefined

  return (
    <main className="live-overlay-shell">
      <header className="live-overlay-header">
        <div className="live-overlay-brand"><span className="overlay-brand-mark"><Swords size={15} /></span><div><b>NEXUS</b><small>{game?.phase === 'InProgress' ? t.live : t.draft}</small></div></div>
        <div className="live-overlay-actions"><span className={`live-overlay-pill ${game?.clientRunning ? 'online' : ''}`}><i /> {patch || 'LoL'}</span><button onClick={() => void window.nexus.closeOverlay()} aria-label={t.close} title={t.close}><X size={15} /></button></div>
      </header>

      {!game?.clientRunning && <div className="live-overlay-empty"><Shield size={22} /><b>{t.noClient}</b></div>}
      {game?.clientRunning && <>
        <div className="live-overlay-phase"><Activity size={14} /><span>{game.phase === 'InProgress' ? t.live : t.draft}</span><strong>{game.phase}</strong></div>
        {hasDraft ? <>
          <div className="live-overlay-matchup">
            <div className="live-overlay-feature">
              {myChampion ? <img src={portrait(game.myChampionId)} alt="" /> : <div className="live-overlay-empty-icon"><Swords size={19} /></div>}
              <div><small>{t.matchup}</small><b>{myChampion?.name ?? t.waiting}</b><span>{roleLabel(role, language)}</span></div>
            </div>
            <span className="live-overlay-vs">VS</span>
            <div className="live-overlay-feature opponent">
              {enemyChampion ? <img src={portrait(game.enemyChampionId ?? 0)} alt="" /> : <div className="live-overlay-empty-icon"><Swords size={19} /></div>}
              <div><small>{t.lane}</small><b>{enemyChampion?.name ?? t.waiting}</b><span>{roleLabel(role, language)}</span></div>
            </div>
          </div>
          <div className="live-overlay-teams">
            {renderTeam(game.myTeam, t.blue, true)}
            {renderTeam(game.enemyTeam, t.red, false)}
          </div>
        </> : <div className="live-overlay-empty"><Swords size={22} /><b>{t.waiting}</b></div>}

        {game.phase === 'InProgress' && <div className="live-overlay-live-stats">
          <div><small>{t.cs}</small><b>{game.cs ?? '—'}</b></div>
          <div><small>{t.csm}</small><b>{game.csPerMinute?.toFixed(1) ?? '—'}</b></div>
          <div><small>TIME</small><b>{game.gameTimeSeconds === null ? '—' : `${Math.floor(game.gameTimeSeconds / 60)}:${String(Math.floor(game.gameTimeSeconds % 60)).padStart(2, '0')}`}</b></div>
        </div>}

        <section className="live-overlay-analysis">
          <div className="live-overlay-section-heading"><BookOpen size={13} /><b>{t.builds}</b><a href={`https://www.op.gg/lol/champions/${championSlug}/build/${rolePath}`} target="_blank" rel="noreferrer">OP.GG ↗</a></div>
          {analysisLoading && <div className="live-overlay-meta-loading">{t.waiting}</div>}
          {analysisError && <p className="live-overlay-meta-error">{t.unavailable}</p>}
          {analysis && <>
            <div className="live-overlay-stats">
              <div><small>{t.tier}</small><b>{analysis.tier || '—'}</b></div>
              <div><small>{t.win}</small><b>{showStats ? `${analysis.winRate!.toFixed(1)}%` : '—'}</b></div>
              <div><small>{t.pick}</small><b>{analysis.pickRate === null ? '—' : `${analysis.pickRate.toFixed(1)}%`}</b></div>
              <div><small>VS WIN</small><b>{analysis.matchupWinRate === null ? '—' : `${analysis.matchupWinRate.toFixed(1)}%`}</b></div>
            </div>
            {analysis.matchupTip && <div className="live-overlay-items"><small>{t.matchup}</small><p>{analysis.matchupTip}</p>{analysis.playStyle && <p>{analysis.playStyle}</p>}</div>}
            {analysis.buildItems.length > 0 && <div className="live-overlay-items"><small>{t.items}</small><p>{analysis.buildItems.slice(0, 6).join(' · ')}</p></div>}
          </>}
          {!analysis && !analysisLoading && !analysisError && <p className="live-overlay-meta-error">{t.unavailable}</p>}
        </section>
      </>}
      <footer className="live-overlay-footer"><span>{t.source}</span><a href="https://u.gg/lol/tier-list" target="_blank" rel="noreferrer">U.GG</a></footer>
    </main>
  )
}
