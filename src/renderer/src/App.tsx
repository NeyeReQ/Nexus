import { useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowUpRight, BarChart3, Bell, BookOpen, Check, ChevronDown, ChevronRight,
  CircleHelp, Crosshair, Flame, Gamepad2, LayoutDashboard, Search, Settings,
  Shield, Swords, Target, Trophy, Users, X, Sparkles, Zap, Globe2, Package,
  ScrollText, Languages, Monitor, ExternalLink
} from 'lucide-react'
import { ddragonLocales, languageOptions, t, type Language, type MessageKey } from './i18n'
import type { RiotLiveGame, RiotMatch, RiotProfile } from '../../main/riot-api'

type Tab = 'Overview' | 'Live Game' | 'Overlay' | 'Champions' | 'Builds' | 'Match History' | 'Settings'
type Champion = { id: string; key: string; name: string; title?: string; tags?: string[] }
type GameItem = { id: string; name: string; description: string; image: string; plaintext: string; total: number }
type Rune = { id: number; name: string; icon: string; shortDesc: string; longDesc: string }
type RunePath = { id: number; name: string; icon: string; runes: Rune[] }

const nav: { id: Tab; key: MessageKey; icon: typeof LayoutDashboard }[] = [
  { id: 'Overview', key: 'overview', icon: LayoutDashboard },
  { id: 'Live Game', key: 'liveGame', icon: Activity },
  { id: 'Overlay', key: 'overlay', icon: Monitor },
  { id: 'Champions', key: 'champions', icon: Swords },
  { id: 'Builds', key: 'builds', icon: BookOpen },
  { id: 'Match History', key: 'matchHistory', icon: BarChart3 },
  { id: 'Settings', key: 'settings', icon: Settings }
]

const regions: { value: string; key: MessageKey }[] = [
  { value: 'EUNE', key: 'regionEune' }, { value: 'EUW', key: 'regionEuw' },
  { value: 'NA', key: 'regionNa' }, { value: 'KR', key: 'regionKr' },
  { value: 'BR', key: 'regionBr' }, { value: 'JP', key: 'regionJp' },
  { value: 'OCE', key: 'regionOce' }
]

function portrait(id: string, patch: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${patch}/img/champion/${id}.png`
}
function itemImage(image: string, patch: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${patch}/img/item/${image}`
}
function runeImage(image: string, patch: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${patch}/img/${image}`
}

function App() {
  const [active, setActive] = useState<Tab>('Overview')
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false)
  const [overlayChampion, setOverlayChampion] = useState(() => localStorage.getItem('nexus-overlay-champion') || 'Ahri')
  const [overlayRole, setOverlayRole] = useState(() => localStorage.getItem('nexus-overlay-role') || 'MID')
  const [overlayMessage, setOverlayMessage] = useState(false)
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('nexus-language')
    return saved === 'pl' || saved === 'en' || saved === 'cs' || saved === 'de' ? saved : 'pl'
  })
  const tr = (key: MessageKey) => t(language, key)
  const [region, setRegion] = useState(() => localStorage.getItem('nexus-region') || 'EUNE')
  const [summoner, setSummoner] = useState(() => localStorage.getItem('nexus-riot-id') || '')
  const [savedRiotId, setSavedRiotId] = useState(() => localStorage.getItem('nexus-riot-id') || '')
  const [search, setSearch] = useState('')
  const [itemSearch, setItemSearch] = useState('')
  const [ally, setAlly] = useState('Katarina')
  const [enemy, setEnemy] = useState('Yasuo')
  const [showNotice, setShowNotice] = useState(true)
  const [matchupRequested, setMatchupRequested] = useState(false)
  const [champions, setChampions] = useState<Champion[]>([])
  const [items, setItems] = useState<GameItem[]>([])
  const [runePaths, setRunePaths] = useState<RunePath[]>([])
  const [catalogTab, setCatalogTab] = useState<'items' | 'runes'>('items')
  const [patch, setPatch] = useState('—')
  const [dataLoaded, setDataLoaded] = useState(false)
  const [dataError, setDataError] = useState(false)
  const [saveMessage, setSaveMessage] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [riotKey, setRiotKey] = useState('')
  const [riotKeyConfigured, setRiotKeyConfigured] = useState(false)
  const [riotKeyBusy, setRiotKeyBusy] = useState(false)
  const [riotProfile, setRiotProfile] = useState<RiotProfile | null>(null)
  const [riotConnecting, setRiotConnecting] = useState(false)
  const [liveGameRefreshing, setLiveGameRefreshing] = useState(false)
  const [riotError, setRiotError] = useState('')
  const [riotFeedback, setRiotFeedback] = useState('')

  useEffect(() => { localStorage.setItem('nexus-language', language) }, [language])
  useEffect(() => { localStorage.setItem('nexus-region', region) }, [region])
  useEffect(() => { localStorage.setItem('nexus-overlay-champion', overlayChampion) }, [overlayChampion])
  useEffect(() => { localStorage.setItem('nexus-overlay-role', overlayRole) }, [overlayRole])

  useEffect(() => {
    let cancelled = false
    void window.nexus.getRiotKeyStatus().then(async (status) => {
      if (cancelled) return
      setRiotKeyConfigured(status.configured)
      if (status.configured && savedRiotId) {
        setRiotConnecting(true)
        try {
          const profile = await window.nexus.connectRiot({ riotId: savedRiotId, region })
          if (!cancelled) setRiotProfile(profile)
        } catch (error) {
          const code = error instanceof Error ? error.message : ''
          const errorKeys: Record<string, MessageKey> = {
            RIOT_KEY_MISSING: 'apiKeyMissing',
            RIOT_KEY_REJECTED: 'riotKeyRejected',
            RIOT_ACCOUNT_NOT_FOUND: 'riotAccountNotFound',
            RIOT_RATE_LIMIT: 'riotRateLimit',
            RIOT_NETWORK_ERROR: 'riotNetworkError',
            RIOT_API_ERROR: 'riotApiError'
          }
          if (!cancelled) setRiotError(errorKeys[code] ?? 'riotApiError')
        } finally {
          if (!cancelled) setRiotConnecting(false)
        }
      }
    }).catch(() => {
      if (!cancelled) setRiotError('riotApiError')
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadGameData() {
      try {
        const versionsResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
        if (!versionsResponse.ok) throw new Error('version list unavailable')
        const versions = await versionsResponse.json() as string[]
        const latest = versions[0]
        const locale = ddragonLocales[language]
        const sortLocale: Record<Language, string> = { pl: 'pl-PL', en: 'en-US', cs: 'cs-CZ', de: 'de-DE' }
        const base = `https://ddragon.leagueoflegends.com/cdn/${latest}/data/${locale}/`
        const [championResponse, itemResponse, runeResponse] = await Promise.all([
          fetch(base + 'champion.json'), fetch(base + 'item.json'), fetch(base + 'runesReforged.json')
        ])
        if (!championResponse.ok || !itemResponse.ok || !runeResponse.ok) throw new Error('game data unavailable')
        const [championPayload, itemPayload, runePayload] = await Promise.all([
          championResponse.json() as Promise<{ data: Record<string, Champion> }>,
          itemResponse.json() as Promise<{ data: Record<string, { name: string; description: string; plaintext?: string; image: { full: string }; gold: { total: number; purchasable: boolean }; maps?: Record<string, boolean>; hideFromAll?: boolean }> }>,
          runeResponse.json() as Promise<Array<{ id: number; name: string; icon: string; slots: Array<{ runes: Rune[] }> }>>
        ])
        if (cancelled) return
        setPatch(latest)
        setChampions(Object.values(championPayload.data).sort((a, b) => a.name.localeCompare(b.name, sortLocale[language])))
        const mappedItems = Object.entries(itemPayload.data)
          .filter(([, value]) => value.gold?.purchasable && value.gold.total > 0 && !value.hideFromAll && value.maps?.['11'] !== false)
          .map(([id, value]) => ({
            id, name: value.name, description: value.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
            image: value.image.full, plaintext: value.plaintext || '', total: value.gold.total
          }))
          .sort((a, b) => a.name.localeCompare(b.name, sortLocale[language]))
        setItems(mappedItems)
        setRunePaths(runePayload.map((path) => ({
          id: path.id, name: path.name, icon: path.icon, runes: path.slots.flatMap((slot) => slot.runes)
        })))
        setDataLoaded(true)
        setDataError(false)
      } catch {
        if (!cancelled) setDataError(true)
      }
    }
    setDataLoaded(false)
    void loadGameData()
    return () => { cancelled = true }
  }, [language])

  const fallbackChampions: Champion[] = [{ id: 'Katarina', key: '55', name: 'Katarina' }, { id: 'Yasuo', key: '157', name: 'Yasuo' }]
  const championOptions = champions.length ? champions : fallbackChampions
  const filteredChampions = useMemo(
    () => champions.filter((champion) => champion.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())),
    [champions, search]
  )
  const filteredItems = useMemo(
    () => items.filter((item) => (item.name + ' ' + item.plaintext).toLocaleLowerCase().includes(itemSearch.toLocaleLowerCase())),
    [items, itemSearch]
  )
  const filteredRunePaths = useMemo(() => runePaths.map((path) => ({
    ...path,
    runes: path.runes.filter((rune) => (rune.name + ' ' + rune.shortDesc).toLocaleLowerCase().includes(itemSearch.toLocaleLowerCase()))
  })).filter((path) => path.runes.length > 0), [runePaths, itemSearch])

  const handleSaveRiotKey = async () => {
    setRiotKeyBusy(true)
    setRiotError('')
    setRiotFeedback('')
    try {
      await window.nexus.saveRiotKey(riotKey)
      setRiotKeyConfigured(true)
      setRiotKey('')
      setRiotFeedback('apiKeyStored')
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      setRiotError(code === 'RIOT_INVALID_KEY_FORMAT' ? 'riotKeyFormat' : 'riotEncryptionError')
    } finally {
      setRiotKeyBusy(false)
    }
  }

  const handleClearRiotKey = async () => {
    setRiotKeyBusy(true)
    setRiotError('')
    setRiotFeedback('')
    try {
      await window.nexus.clearRiotKey()
      setRiotKeyConfigured(false)
      setRiotProfile(null)
      setRiotFeedback('apiKeyCleared')
    } catch {
      setRiotError('riotApiError')
    } finally {
      setRiotKeyBusy(false)
    }
  }

  const handleConnectRiot = async () => {
    setRiotConnecting(true)
    setRiotError('')
    setRiotFeedback('')
    try {
      const result = await window.nexus.connectRiot({ riotId: summoner.trim(), region })
      setRiotProfile(result)
      setSummoner(result.riotId)
      setSavedRiotId(result.riotId)
      localStorage.setItem('nexus-riot-id', result.riotId)
      setSaveError(false)
      setSaveMessage(false)
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      const errorKeys: Record<string, MessageKey> = {
        RIOT_KEY_MISSING: 'apiKeyMissing',
        RIOT_INVALID_ID: 'riotIdInvalid',
        RIOT_KEY_REJECTED: 'riotKeyRejected',
        RIOT_ACCOUNT_NOT_FOUND: 'riotAccountNotFound',
        RIOT_SUMMONER_NOT_FOUND: 'riotSummonerNotFound',
        RIOT_RATE_LIMIT: 'riotRateLimit',
        RIOT_NETWORK_ERROR: 'riotNetworkError',
        RIOT_API_ERROR: 'riotApiError'
      }
      setRiotError(errorKeys[code] ?? 'riotApiError')
    } finally {
      setRiotConnecting(false)
    }
  }

  const handleRefreshLiveGame = async () => {
    if (!riotProfile) return
    setLiveGameRefreshing(true)
    setRiotError('')
    try {
      const liveGame = await window.nexus.refreshLiveGame({ puuid: riotProfile.puuid, region })
      setRiotProfile((current) => current ? { ...current, liveGame } : current)
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      setRiotError(code === 'RIOT_KEY_MISSING' ? 'apiKeyMissing' : code === 'RIOT_KEY_REJECTED' ? 'riotKeyRejected' : code === 'RIOT_RATE_LIMIT' ? 'riotRateLimit' : 'riotApiError')
    } finally {
      setLiveGameRefreshing(false)
    }
  }

  const soloRank = riotProfile?.ranks.find((rank) => rank.queueType === 'RANKED_SOLO_5x5')
  const soloGames = soloRank ? soloRank.wins + soloRank.losses : 0
  const soloWinRate = soloGames ? `${Math.round((soloRank!.wins / soloGames) * 100)}%` : '—'
  const mostPlayedChampionId = riotProfile?.matches.reduce((counts, match) => {
    counts[match.championId] = (counts[match.championId] ?? 0) + 1
    return counts
  }, {} as Record<number, number>)
  const mostPlayedChampion = mostPlayedChampionId
    ? champions.find((champion) => Number(champion.key) === Number(Object.entries(mostPlayedChampionId).sort((a, b) => b[1] - a[1])[0]?.[0]))?.name
    : undefined
  const formatMatchDate = (timestamp: number) => new Date(timestamp).toLocaleDateString(
    language === 'de' ? 'de-DE' : language === 'cs' ? 'cs-CZ' : language === 'pl' ? 'pl-PL' : 'en-US',
    { day: '2-digit', month: 'short' }
  )
  const queueKey = (queueId: number): MessageKey => {
    if (queueId === 420) return 'queueSolo'
    if (queueId === 440) return 'queueFlex'
    if (queueId === 450) return 'queueAram'
    if (queueId === 400 || queueId === 430) return 'queueDraft'
    return 'queueOther'
  }

  const ownChampionStats = useMemo(() => {
    if (!riotProfile) return []
    const totals = new Map<number, { games: number; wins: number; totalCs: number; totalMinutes: number }>()
    for (const match of riotProfile.matches) {
      const current = totals.get(match.championId) ?? { games: 0, wins: 0, totalCs: 0, totalMinutes: 0 }
      current.games += 1
      current.wins += match.win ? 1 : 0
      current.totalCs += match.cs
      current.totalMinutes += match.gameDuration / 60
      totals.set(match.championId, current)
    }
    return [...totals.entries()].map(([championId, value]) => ({
      championId,
      games: value.games,
      winRate: value.games > 0 ? (value.wins / value.games) * 100 : 0,
      csPerMinute: value.totalMinutes > 0 ? value.totalCs / value.totalMinutes : 0
    })).sort((a, b) => b.games - a.games).slice(0, 6)
  }, [riotProfile])

  const handleOpenOverlay = async () => {
    setOverlayMessage(false)
    try {
      await window.nexus.openOverlay({ championId: overlayChampion, language, role: overlayRole, patch: patch === '—' ? '' : patch })
      setOverlayMessage(true)
    } catch {
      setRiotError('riotApiError')
    }
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Swords size={21} strokeWidth={2.5} /><span className="brand-glint" /></div>
          <div><strong>NEXUS</strong><span>{tr('brandSubtitle')}</span></div>
        </div>
        <div className="nav-caption">{tr('workspace')}</div>
        <nav>
          {nav.map(({ id, key, icon: Icon }) => (
            <button key={id} className={`nav-item ${active === id ? 'active' : ''}`} onClick={() => setActive(id)}>
              <Icon size={18} /><span>{tr(key)}</span>{id === 'Live Game' && <i className="live-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="riot-status"><span className="status-dot" /><div><b>{tr('dataConnection')}</b><small>{riotProfile ? tr('connectedAs') : tr('demoMode')}</small></div></div>
          <button className="profile-button" onClick={() => setActive('Settings')}><div className="avatar">N</div><div><b>{savedRiotId || tr('summonerProfile')}</b><small>{savedRiotId ? tr('localOnly') : tr('connectRiot')}</small></div><ChevronDown size={15} /></button>
          <div className="version">NEXUS v0.3.0 <span>{tr('preRelease')}</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb"><span>{tr('workspace')}</span><ChevronRight size={14} /><b>{tr(nav.find((item) => item.id === active)?.key ?? 'overview')}</b></div>
          <div className="top-actions">
            <div className="language-dropdown">
              <button className="language-select" title={tr('language')} aria-label={tr('language')} aria-expanded={languageMenuOpen} onClick={() => setLanguageMenuOpen((open) => !open)}>
                <Languages size={15} /><span>{languageOptions.find((option) => option.value === language)?.label}</span><ChevronDown size={13} />
              </button>
              {languageMenuOpen && <div className="language-menu" role="menu">
                {languageOptions.map((option) => <button key={option.value} role="menuitemradio" aria-checked={language === option.value} className={language === option.value ? 'selected' : ''} onClick={() => { setLanguage(option.value); setLanguageMenuOpen(false) }}>
                  <span className="language-code">{option.value.toUpperCase()}</span><span>{option.label}</span>{language === option.value && <Check size={15} />}
                </button>)}
              </div>}
            </div>
            <label className="region-select" title={tr('platform')}><span className="status-dot" /><select aria-label={tr('platform')} value={region} onChange={(e) => setRegion(e.target.value)}>{regions.map((item) => <option key={item.value} value={item.value}>{item.value}</option>)}</select><ChevronDown size={13} /></label>
            <button className="icon-button" aria-label={tr('notifications')} title={tr('notifications')} onClick={() => { setShowNotice(true); setActive('Overview') }}><Bell size={17} /></button>
            <div className="top-avatar">N</div>
          </div>
        </header>

        <div className="page-content">
          {active === 'Overview' && <>
            <section className="welcome-row">
              <div><div className="eyebrow"><span className="eyebrow-line" /> {tr('competitiveEdge')}</div><h1>{tr('welcome')} <em>Nexus.</em></h1><p>{tr('welcomeLead')}</p></div>
              <div className="patch-card"><span className="patch-icon"><Shield size={17} /></span><div><small>{tr('gameData')}</small><b>{patch}</b><span>{tr('staticReference')}</span></div><span className={`patch-live ${dataLoaded ? 'is-ready' : ''}`}>{dataLoaded ? tr('connected') : tr('loading')}</span></div>
            </section>

            {showNotice && <div className="notice"><div className="notice-icon"><CircleHelp size={18} /></div><div><b>{tr('previewTitle')}</b><p>{tr('previewBody')}</p></div><button onClick={() => setShowNotice(false)} aria-label={tr('dismiss')} title={tr('dismiss')}><X size={16} /></button></div>}

            <div className="section-heading"><div><span className="eyebrow">{tr('dashboard')}</span><h2>{tr('performance')}</h2></div><button className="subtle-button" onClick={() => setActive('Settings')}><Settings size={15} /> {tr('configure')}</button></div>
            <div className="stat-grid">
              <StatCard icon={Trophy} label={tr('currentRank')} value={soloRank ? `${soloRank.tier} ${soloRank.rank}` : '—'} detail={soloRank ? `${soloRank.leaguePoints} LP · ${soloRank.wins}W / ${soloRank.losses}L` : tr('connectAccount')} />
              <StatCard icon={Target} label={tr('winRate')} value={soloWinRate} detail={soloGames ? tr('rankedSolo') : tr('waitingMatches')} />
              <StatCard icon={Gamepad2} label={tr('gamesPlayed')} value={soloGames ? String(soloGames) : '—'} detail={soloGames ? tr('rankedSolo') : tr('noAccount')} />
              <StatCard icon={Flame} label={tr('mainChampion')} value={mostPlayedChampion ?? '—'} detail={riotProfile ? tr('recentMatches') : tr('mostPlayed')} />
            </div>

            <div className="content-grid">
              <section className="panel recent-panel">
                <div className="panel-heading"><div><span className="eyebrow">{tr('yourActivity')}</span><h3>{tr('recentMatches')}</h3></div><button className="text-button" onClick={() => setActive('Match History')}>{tr('viewAll')} <ChevronRight size={14} /></button></div>
                {riotProfile ? <div className="matches-list">{riotProfile.matches.slice(0, 5).map((match) => <MatchRow key={match.matchId} match={match} champions={champions} patch={patch} tr={tr} formatDate={formatMatchDate} queueKey={queueKey} />)}</div> : <div className="empty-state"><div className="empty-icon"><BarChart3 size={22} /></div><b>{tr('historyEmptyTitle')}</b><p>{tr('historyEmptyBody')}</p><button className="primary-button small" onClick={() => setActive('Settings')}>{tr('connectAccount')} <ChevronRight size={15} /></button></div>}
              </section>
              <section className="panel quick-panel">
                <div className="panel-heading"><div><span className="eyebrow">{tr('quickAccess')}</span><h3>{tr('toolsInsights')}</h3></div></div>
                <button className="quick-link" onClick={() => setActive('Live Game')}><span className="quick-icon red"><Activity size={17} /></span><span><b>{tr('liveAnalysis')}</b><small>{tr('liveAnalysisDesc')}</small></span><ChevronRight size={16} /></button>
                <button className="quick-link" onClick={() => setActive('Champions')}><span className="quick-icon"><Swords size={17} /></span><span><b>{tr('championExplorer')}</b><small>{tr('championExplorerDesc')}</small></span><ChevronRight size={16} /></button>
                <button className="quick-link" onClick={() => setActive('Builds')}><span className="quick-icon"><BookOpen size={17} /></span><span><b>{tr('buildDatabase')}</b><small>{tr('buildDatabaseDesc')}</small></span><ChevronRight size={16} /></button>
              </section>
            </div>
            {riotProfile && <section className="panel own-performance-panel">
              <div className="panel-heading"><div><span className="eyebrow">{tr('personalDataOnly')}</span><h3>{tr('ownPerformance')}</h3></div><span className="demo-tag">{tr('csPostGameOnly')}</span></div>
              {ownChampionStats.length === 0 ? <p>{tr('noOwnStats')}</p> : <div className="own-performance-list">
                {ownChampionStats.map((stats) => {
                  const champion = champions.find((item) => Number(item.key) === stats.championId)
                  return <div className="own-performance-row" key={stats.championId}>
                    {champion ? <img src={portrait(champion.id, patch)} alt="" /> : <div className="match-unknown"><Swords size={16} /></div>}
                    <b>{champion?.name ?? tr('champion')}</b><span>{stats.games} {tr('gamesCount')}</span>
                    <div className="own-winrate"><i style={{ width: stats.winRate + '%' }} /><strong>{Math.round(stats.winRate)}%</strong></div>
                    <small>{stats.csPerMinute.toFixed(1)} {tr('csPerMinute')}</small>
                  </div>
                })}
              </div>}
            </section>}
          </>}

          {active === 'Live Game' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> {tr('draftIntelligence')}</div><h1>{tr('championSelect')}</h1><p className="page-lead">{tr('draftLead')}</p>
            {riotProfile?.liveGame ? <CurrentGameCard game={riotProfile.liveGame} champions={champions} patch={patch} tr={tr} refreshing={liveGameRefreshing} onRefresh={() => void handleRefreshLiveGame()} /> : <div className="notice live-game-note"><div className="notice-icon"><Activity size={18} /></div><div><b>{tr('currentMatchup')}</b><p>{riotProfile ? tr('noLiveGame') : tr('connectedAccountNeeded')}</p></div>{riotProfile ? <button className="subtle-button" disabled={liveGameRefreshing} onClick={() => void handleRefreshLiveGame()}>{liveGameRefreshing ? tr('loading') : tr('updateLiveGame')}</button> : <button className="subtle-button" onClick={() => setActive('Settings')}>{tr('connectAccount')}</button>}</div>}
            <div className="draft-layout">
              <div className="panel draft-picker">
                <div className="panel-heading"><div><span className="eyebrow">{tr('matchupLab')}</span><h3>{tr('buildMatchup')}</h3></div><span className="demo-tag">{tr('preview')}</span></div>
                <div className="pick-columns">
                  <ChampionPicker title={tr('yourPick')} value={ally} onChange={(value) => { setAlly(value); setMatchupRequested(false) }} options={championOptions} patch={patch} />
                  <div className="versus">VS</div>
                  <ChampionPicker title={tr('opponent')} value={enemy} onChange={(value) => { setEnemy(value); setMatchupRequested(false) }} options={championOptions} patch={patch} />
                </div>
                <div className="draft-footer"><span>{tr('manualPreview')}</span><button className="primary-button" onClick={() => setMatchupRequested(true)}>{tr('analyzeMatchup')} <Crosshair size={16} /></button></div>
              </div>
              <div className="panel analysis-panel"><span className="eyebrow">{tr('matchupReport')}</span><div className="analysis-placeholder"><Crosshair size={25} /><b>{matchupRequested ? (championOptions.find((champion) => champion.id === ally)?.name ?? ally) + ' vs ' + (championOptions.find((champion) => champion.id === enemy)?.name ?? enemy) : tr('matchupInsights')}</b><p>{matchupRequested ? tr('selectedMatchup') : tr('matchupPlaceholder')}</p><div className="analysis-points"><span><ArrowUpRight size={14} /> {tr('lanePerformance')}</span><span><Users size={14} /> {tr('teamSynergy')}</span><span><Target size={14} /> {tr('counterPicks')}</span></div></div></div>
            </div>
          </section>}

          {active === 'Overlay' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> {tr('overlay')}</div>
            <h1>{tr('overlayTitle')}</h1>
            <p className="page-lead">{tr('overlayLead')}</p>
            <div className="overlay-setup-grid">
              <div className="panel settings-card">
                <div className="settings-card-heading"><span className="settings-icon"><Monitor size={17} /></span><h3>{tr('overlayChampion')}</h3></div>
                <label>{tr('champion')}</label>
                <select className="field" value={overlayChampion} onChange={(event) => setOverlayChampion(event.target.value)}>{championOptions.map((champion) => <option key={champion.id} value={champion.id}>{champion.name}</option>)}</select>
                <label>{tr('overlayRole')}</label>
                <select className="field" value={overlayRole} onChange={(event) => setOverlayRole(event.target.value)}>
                  <option value="TOP">{tr('roleTop')}</option><option value="JUNGLE">{tr('roleJungle')}</option><option value="MID">{tr('roleMid')}</option><option value="ADC">{tr('roleAdc')}</option><option value="SUPPORT">{tr('roleSupport')}</option>
                </select>
                <button className="primary-button" disabled={!dataLoaded} onClick={() => void handleOpenOverlay()}>{tr('overlayOpen')} <ExternalLink size={15} /></button>
                {overlayMessage && <div className="save-feedback"><Sparkles size={14} /> {tr('overlayOpenSuccess')}</div>}
              </div>
              <div className="panel overlay-setup-preview">
                <div className="panel-heading"><div><span className="eyebrow">{tr('overlayStaticTitle')}</span><h3>{championOptions.find((champion) => champion.id === overlayChampion)?.name ?? overlayChampion}</h3></div><span className="demo-tag">{patch}</span></div>
                <div className="overlay-setup-champion">
                  <img src={portrait(overlayChampion, patch)} alt="" />
                  <div><b>{championOptions.find((champion) => champion.id === overlayChampion)?.title ?? tr('champion')}</b><span>{overlayRole}</span></div>
                </div>
                <p>{tr('overlayStaticNote')}</p>
                <p>{tr('overlayUseBorderless')}</p>
                <div className="overlay-meta-links">
                  <a className="external-meta-link" href="https://u.gg/lol/tier-list" target="_blank" rel="noreferrer"><ExternalLink size={14} /> {tr('globalTierList')}</a>
                  <a className="external-meta-link" href={`https://u.gg/lol/champions/${overlayChampion.toLowerCase().replace(/[^a-z0-9]+/g, '-')}/build/${({ TOP: 'top', JUNGLE: 'jungle', MID: 'mid', ADC: 'adc', SUPPORT: 'support' } as Record<string, string>)[overlayRole] || 'mid'}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> {tr('openUgg')}</a>
                </div>
              </div>
            </div>
          </section>}
          {active === 'Champions' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> {tr('championDatabase')}</div><h1>{tr('championHub')}</h1><p className="page-lead">{tr('championLead')}</p>
            <div className="toolbar"><div className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('searchChampions')} /></div><span className="result-count">{filteredChampions.length} {tr('of')} {champions.length} {tr('championsCount')} · {tr('dataDragon')}</span></div>
            {dataError && <div className="notice"><div className="notice-icon"><CircleHelp size={18} /></div><div><b>{tr('championDataUnavailable')}</b><p>{tr('championLoadError')}</p></div></div>}
            <div className="champion-grid">{filteredChampions.map((champion) => <button className="champion-tile" key={champion.id} onClick={() => { setAlly(champion.id); setActive('Live Game') }}><img src={portrait(champion.id, patch)} alt="" /><span>{champion.name}</span><ChevronRight size={14} /></button>)}</div>
            {!dataLoaded && <div className="loading-line"><span className="loading-orb" /> {tr('loadingData')}</div>}
          </section>}

          {active === 'Builds' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> {tr('itemRuneData')}</div><h1>{tr('buildLibrary')}</h1><p className="page-lead">{tr('buildLead')}</p>
            <div className="catalog-toolbar">
              <div className="catalog-tabs">
                <button className={catalogTab === 'items' ? 'selected' : ''} onClick={() => { setCatalogTab('items'); setItemSearch('') }}><Package size={15} /> {tr('items')}</button>
                <button className={catalogTab === 'runes' ? 'selected' : ''} onClick={() => { setCatalogTab('runes'); setItemSearch('') }}><ScrollText size={15} /> {tr('runes')}</button>
              </div>
              <div className="search-box catalog-search"><Search size={17} /><input value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} placeholder={catalogTab === 'items' ? tr('searchItems') : tr('searchRunes')} /></div>
            </div>
            {catalogTab === 'items' ? <>
              <div className="catalog-note"><Zap size={15} /> {tr('itemDataNote')}</div>
              <div className="item-grid">{filteredItems.map((item) => <article className="item-tile" key={item.id}><img src={itemImage(item.image, patch)} alt="" /><div className="item-copy"><b>{item.name}</b><p>{item.plaintext || tr('noDescription')}</p></div><strong>{item.total.toLocaleString(language === 'de' ? 'de-DE' : language === 'cs' ? 'cs-CZ' : language === 'pl' ? 'pl-PL' : 'en-US')} <span>g</span></strong></article>)}</div>
              {dataLoaded && filteredItems.length === 0 && <div className="empty-catalog">{tr('noItems')}</div>}
            </> : <>
              <div className="catalog-note"><Zap size={15} /> {tr('runeDataNote')}</div>
              <div className="rune-path-list">{filteredRunePaths.map((path) => <section className="rune-path" key={path.id}><div className="rune-path-title"><img src={runeImage(path.icon, patch)} alt="" /><h3>{path.name}</h3><span>{path.runes.length}</span></div><div className="rune-grid">{path.runes.map((rune) => <article className="rune-tile" key={rune.id}><img src={runeImage(rune.icon, patch)} alt="" /><div><b>{rune.name}</b><p>{rune.shortDesc.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()}</p></div></article>)}</div></section>)}</div>
              {dataLoaded && filteredRunePaths.length === 0 && <div className="empty-catalog">{tr('noRunes')}</div>}
            </>}
            {!dataLoaded && <div className="loading-line"><span className="loading-orb" /> {tr('loadingData')}</div>}
          </section>}

          {active === 'Match History' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line" /> {tr('matchAnalytics')}</div><h1>{tr('matchHistoryTitle')}</h1><p className="page-lead">{tr('matchHistoryLead')}</p>{riotProfile ? <div className="panel history-panel"><div className="panel-heading"><div><span className="eyebrow">{tr('connectedAs')}</span><h3>{riotProfile.riotId}</h3></div><span className="profile-level">{tr('profileLevel')} {riotProfile.summonerLevel}</span></div><div className="matches-list full">{riotProfile.matches.map((match) => <MatchRow key={match.matchId} match={match} champions={champions} patch={patch} tr={tr} formatDate={formatMatchDate} queueKey={queueKey} />)}</div></div> : <div className="panel coming-panel"><div className="coming-icon"><BarChart3 size={24} /></div><h3>{tr('noMatchData')}</h3><p>{tr('matchDataBody')}</p><button className="subtle-button" onClick={() => setActive('Settings')}>{tr('openSettings')} <ChevronRight size={15} /></button></div>}</section>}

          {active === 'Settings' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line" /> {tr('preferences')}</div><h1>{tr('nexusSettings')}</h1><p className="page-lead">{tr('settingsLead')}</p>
            <div className="settings-layout">
              <div className="panel settings-card">
                <div className="settings-card-heading"><span className="settings-icon"><Shield size={17} /></span><h3>{tr('riotAccount')}</h3></div>
                <p>{tr('riotAccountBody')}</p>
                <label>{tr('apiKeyLabel')}</label>
                <input className="field" type="password" autoComplete="off" value={riotKey} onChange={(event) => setRiotKey(event.target.value)} placeholder={tr('apiKeyPlaceholder')} />
                <div className="settings-actions"><button className="primary-button" disabled={!riotKey.trim() || riotKeyBusy} onClick={() => void handleSaveRiotKey()}>{tr('storeApiKey')} <ChevronRight size={15} /></button><button className="subtle-button" disabled={!riotKeyConfigured || riotKeyBusy} onClick={() => void handleClearRiotKey()}>{tr('clearApiKey')}</button></div>
                {riotKeyConfigured && <div className="save-feedback"><Sparkles size={14} /> {tr('apiKeyStored')}</div>}
                <small className="field-note">{tr('apiKeyHelp')} <a href="https://developer.riotgames.com/" target="_blank" rel="noreferrer">{tr('riotKeyHelpLink')}</a></small>
                <div className="settings-divider" />
                <label>{tr('riotId')}</label>
                <input className="field" value={summoner} onChange={(event) => { setSummoner(event.target.value); setRiotError('') }} placeholder={tr('riotIdPlaceholder')} />
                <label>{tr('platform')}</label>
                <select className="field" value={region} onChange={(event) => setRegion(event.target.value)}>{regions.map((item) => <option key={item.value} value={item.value}>{tr(item.key)}</option>)}</select>
                <button className="primary-button" disabled={riotConnecting || !summoner.includes('#')} onClick={() => void handleConnectRiot()}>{riotConnecting ? tr('connecting') : tr('connectAccountButton')} <ChevronRight size={15} /></button>
                {riotProfile && <div className="save-feedback"><Sparkles size={14} /> {tr('connectedAs')}: {riotProfile.riotId}</div>}
                {riotError && <div className="save-error">{tr(riotError as MessageKey)}</div>}
                {riotFeedback && <div className="save-feedback">{tr(riotFeedback as MessageKey)}</div>}
              </div>
              <div className="panel settings-card"><div className="settings-card-heading"><span className="settings-icon"><Globe2 size={17} /></span><h3>{tr('appSettings')}</h3></div>
                <div className="setting-row"><span><b>{tr('language')}</b><small>{tr('languageDescription')}</small></span><select className="inline-select" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>{languageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
                <div className="setting-row"><span><b>{tr('appVersion')}</b><small>{tr('installedBuild')}</small></span><strong>0.3.0</strong></div>
                <div className="setting-row"><span><b>{tr('dataMode')}</b><small>{tr('externalServices')}</small></span><strong className="muted-value">{tr('previewMode')}</strong></div>
                <div className="setting-row"><span><b>{tr('selectedRegion')}</b><small>{tr('platform')}</small></span><strong>{region}</strong></div>
                <div className="setting-row"><span><b>{tr('officialData')}</b><small>{tr('patchVersion')}</small></span><strong>{patch}</strong></div>
              </div>
            </div>
            <div className="notice riot-legal-notice"><div className="notice-icon"><Shield size={17} /></div><div><b>NEXUS · Riot Games</b><p>{tr('riotLegalNotice')}</p></div></div>
          </section>}
        </div>
      </main>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, detail }: { icon: typeof Trophy; label: string; value: string; detail: string }) {
  return <div className="panel stat-card"><div className="stat-top"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{detail}</small></div>
}

function CurrentGameCard({ game, champions, patch, tr, refreshing, onRefresh }: {
  game: RiotLiveGame
  champions: Champion[]
  patch: string
  tr: (key: MessageKey) => string
  refreshing: boolean
  onRefresh: () => void
}) {
  const elapsed = `${Math.floor(game.gameLength / 60)}:${String(game.gameLength % 60).padStart(2, '0')}`
  const team = (teamId: number) => game.participants.filter((participant) => participant.teamId === teamId)
  const renderPlayer = (participant: RiotLiveGame['participants'][number]) => {
    const champion = champions.find((item) => Number(item.key) === participant.championId)
    return <div className="live-player" key={participant.puuid}>
      {champion ? <img src={portrait(champion.id, patch)} alt="" /> : <div className="match-unknown"><Swords size={16} /></div>}
      <span>{champion?.name ?? tr('champion')}</span>
    </div>
  }
  return <section className="panel current-game-card">
    <div className="panel-heading"><div><span className="eyebrow">{tr('liveGameFound')}</span><h3>{tr('currentMatchup')}</h3></div><div className="live-game-meta"><span className="live-badge"><i /> {tr('liveStatus')}</span><span>{game.gameMode}</span><b>{tr('gameStarted')} {elapsed}</b><button className="subtle-button" disabled={refreshing} onClick={onRefresh}>{refreshing ? tr('loading') : tr('updateLiveGame')}</button></div></div>
    <div className="live-teams">
      <div className="live-team blue"><h4>{tr('teamBlue')}</h4><div>{team(100).map(renderPlayer)}</div></div>
      <div className="live-team red"><h4>{tr('teamRed')}</h4><div>{team(200).map(renderPlayer)}</div></div>
    </div>
  </section>
}

function MatchRow({ match, champions, patch, tr, formatDate, queueKey }: {
  match: RiotMatch
  champions: Champion[]
  patch: string
  tr: (key: MessageKey) => string
  formatDate: (timestamp: number) => string
  queueKey: (queueId: number) => MessageKey
}) {
  const champ = champions.find((item) => Number(item.key) === match.championId)
  const duration = `${Math.floor(match.gameDuration / 60)}:${String(match.gameDuration % 60).padStart(2, '0')}`
  return <div className={`match-row ${match.win ? 'win' : 'loss'}`}>
    {champ ? <img src={portrait(champ.id, patch)} alt="" /> : <div className="match-unknown"><Swords size={16} /></div>}
    <div className="match-main"><b>{champ?.name ?? tr('champion')}</b><small>{tr(queueKey(match.queueId))} · {formatDate(match.gameCreation)}</small></div>
    <div className="match-kda"><b>{match.kills} / {match.deaths} / {match.assists}</b><small>K / D / A</small></div>
    <div className="match-cs"><b>{match.cs}</b><small>{tr('totalCs')}</small></div>
    <div className="match-cs"><b>{match.csPerMinute.toFixed(1)}</b><small>{tr('csPerMinute')}</small></div>
    <div className="match-duration"><b>{duration}</b><small>{tr('matchDuration')}</small></div>
    <strong className="match-result">{match.win ? tr('matchWin') : tr('matchLoss')}</strong>
  </div>
}

function ChampionPicker({ title, value, onChange, options, patch }: { title: string; value: string; onChange: (value: string) => void; options: Champion[]; patch: string }) {
  const selected = options.find((champion) => champion.id === value) ?? options[0]
  return <div className="champion-picker"><label>{title}</label><div className="selected-champion"><img src={portrait(selected.id, patch)} alt="" /><b>{selected.name}</b></div><select value={selected.id} onChange={(e) => onChange(e.target.value)}>{options.map((champion) => <option key={champion.id} value={champion.id}>{champion.name}</option>)}</select></div>
}

export default App
