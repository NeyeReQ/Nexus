import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, BookOpen, ChevronDown, ChevronRight, CircleHelp, ExternalLink, Globe2, LayoutDashboard, Monitor, Search, Settings, Shield, Swords, Trophy } from 'lucide-react'
import type { NexusGameState } from '../../main/game-client'
import type { MetaChampion, ChampionAnalysis } from '../../main/meta-provider'

type Language = 'pl' | 'en' | 'cs' | 'de'
type Lane = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT'
type Page = 'Overview' | 'Live Game' | 'Meta' | 'Settings'
type Champion = { id: string; key: string; name: string; title?: string }

const dictionary = {
  pl: { overview:'Pulpit', live:'Wykrywanie gry', meta:'Meta i buildy', settings:'Ustawienia', subtitle:'NEXUS sam wykrywa grę, dobiera matchup i pobiera aktualne statystyki z publicznych źródeł.', status:'STATUS GRY', patch:'PATCH', noClient:'Nie wykryto klienta League of Legends', noClientDesc:'Uruchom klienta LoL. NEXUS automatycznie połączy się z lokalnym klientem.', connected:'Klient wykryty', phase:'Faza gry', openOverlay:'Otwórz overlay', autoOverlay:'Automatycznie otwieraj overlay w champ select', enabled:'Włączone', disabled:'Wyłączone', myTeam:'TWOJA DRUŻYNA', enemyTeam:'DRUŻYNA PRZECIWNA', matchup:'TWÓJ MATCHUP', waiting:'Oczekiwanie na wybory bohaterów…', noMatchup:'Matchup pojawi się automatycznie po wykryciu wyborów.', lane:'ALEJA', cs:'CS', csm:'CS / MIN', time:'CZAS GRY', top50:'TOP 50 BOHATERÓW', top:'Top', jungle:'Jungle', mid:'Mid', adc:'ADC', support:'Support', tier:'TIER', win:'WIN RATE', pick:'PICK RATE', ban:'BAN RATE', games:'GIER', loading:'Pobieranie danych…', failed:'Nie udało się pobrać statystyk z OP.GG.', source:'Źródło danych', refresh:'Odśwież statystyki', settingsTitle:'Ustawienia Nexusa', language:'Język aplikacji', region:'Region statystyk', overlayHint:'Osobne, ruchome okno nad grą. Pozycję możesz zmienić, przeciągając pasek tytułu.', dataPolicy:'NEXUS korzysta z lokalnego interfejsu klienta League oraz Live Client Data API. Nie wymaga Riot API key ani logowania na konto.', noStats:'Brak danych dla tego bohatera / alei.', sourceInfo:'OP.GG: globalne dane z bieżącego patcha i domyślnego bracketu rankingu. U.GG to dodatkowe źródło buildów.', openUgg:'Otwórz U.GG', analysis:'ANALIZA MATCHUPU', unavailable:'Niedostępne', build:'Build', autoInfo:'Overlay otworzy się automatycznie po rozpoczęciu champ select.', detected:'Automatyczne wykrywanie meczu', detectedBody:'NEXUS sprawdza lokalny klient gry, rozpoznaje fazę, wybory bohaterów i Twoje CS/min bez używania klucza Riot.', legal:'NEXUS nie jest powiązany z Riot Games. Nie odczytuje pamięci procesu gry ani nie ujawnia ukrytych informacji.', current:'AKTUALNY MECZ', noPicks:'Nie ma jeszcze wykrytych picków.', gameRunning:'Wykryto aktywną grę', champ:'Bohater', searching:'Wyszukaj bohatera…', noBuild:'OP.GG nie zwróciło listy builda w tym zapytaniu.', selected:'Wybrany bohater', opponent:'Przeciwnik', unavailableStats:'Statystyki są chwilowo niedostępne.' },
  en: { overview:'Dashboard', live:'Game detection', meta:'Meta & builds', settings:'Settings', subtitle:'NEXUS detects your game, resolves the matchup and fetches current statistics from public sources.', status:'GAME STATUS', patch:'PATCH', noClient:'League of Legends client not detected', noClientDesc:'Start the LoL client. NEXUS will automatically connect to the local client.', connected:'Client detected', phase:'Game phase', openOverlay:'Open overlay', autoOverlay:'Automatically open overlay in champion select', enabled:'Enabled', disabled:'Disabled', myTeam:'YOUR TEAM', enemyTeam:'OPPOSING TEAM', matchup:'YOUR MATCHUP', waiting:'Waiting for champion picks…', noMatchup:'Your matchup appears automatically once picks are detected.', lane:'LANE', cs:'CS', csm:'CS / MIN', time:'GAME TIME', top50:'TOP 50 CHAMPIONS', top:'Top', jungle:'Jungle', mid:'Mid', adc:'ADC', support:'Support', tier:'TIER', win:'WIN RATE', pick:'PICK RATE', ban:'BAN RATE', games:'GAMES', loading:'Loading data…', failed:'Could not load OP.GG statistics.', source:'Data source', refresh:'Refresh statistics', settingsTitle:'NEXUS settings', language:'App language', region:'Stats region', overlayHint:'A separate movable always-on-top window. Drag its title bar to reposition it.', dataPolicy:'NEXUS uses the local League Client API and Live Client Data API. No Riot API key or account login is required.', noStats:'No data returned for this champion / lane.', sourceInfo:'OP.GG provides global current-patch stats using its default rank bracket. U.GG is an additional build source.', openUgg:'Open U.GG', analysis:'MATCHUP ANALYSIS', unavailable:'Unavailable', build:'Build', autoInfo:'The overlay opens automatically when champion select starts.', detected:'Automatic match detection', detectedBody:'NEXUS checks the local game client, detects the phase, champion picks and your CS/min without a Riot API key.', legal:'NEXUS is not endorsed by Riot Games. It does not read game process memory or reveal hidden information.', current:'CURRENT MATCH', noPicks:'No champion picks detected yet.', gameRunning:'Active game detected', champ:'Champion', searching:'Search champions…', noBuild:'OP.GG did not return a build list for this query.', selected:'Selected champion', opponent:'Opponent', unavailableStats:'Stats are temporarily unavailable.' },
  cs: { overview:'Přehled', live:'Detekce hry', meta:'Meta a buildy', settings:'Nastavení', subtitle:'NEXUS rozpozná hru, matchup a stáhne aktuální statistiky z veřejných zdrojů.', status:'STAV HRY', patch:'PATCH', noClient:'Klient League of Legends nebyl nalezen', noClientDesc:'Spusť klienta LoL. NEXUS se automaticky připojí k místnímu klientovi.', connected:'Klient nalezen', phase:'Fáze hry', openOverlay:'Otevřít overlay', autoOverlay:'Automaticky otevřít overlay při výběru šampionů', enabled:'Zapnuto', disabled:'Vypnuto', myTeam:'TVŮJ TÝM', enemyTeam:'PROTĚJŠÍ TÝM', matchup:'TVŮJ MATCHUP', waiting:'Čekám na výběr šampionů…', noMatchup:'Matchup se zobrazí po rozpoznání výběrů.', lane:'LINKA', cs:'CS', csm:'CS / MIN', time:'ČAS HRY', top50:'TOP 50 ŠAMPIONŮ', top:'Top', jungle:'Jungle', mid:'Mid', adc:'ADC', support:'Support', tier:'TIER', win:'WIN RATE', pick:'PICK RATE', ban:'BAN RATE', games:'HER', loading:'Načítání dat…', failed:'Statistiky OP.GG se nepodařilo načíst.', source:'Zdroj dat', refresh:'Obnovit statistiky', settingsTitle:'Nastavení NEXUS', language:'Jazyk aplikace', region:'Region statistik', overlayHint:'Samostatné pohyblivé okno nad hrou. Přesuň ho přetažením horní lišty.', dataPolicy:'NEXUS používá místní API klienta League a Live Client Data API. Nepotřebuje Riot API key ani přihlášení k účtu.', noStats:'Pro tohoto šampiona / linku nejsou dostupná data.', sourceInfo:'OP.GG poskytuje globální statistiky aktuálního patche ve výchozím rank bracketu. U.GG je další zdroj buildů.', openUgg:'Otevřít U.GG', analysis:'ANALÝZA MATCHUPU', unavailable:'Nedostupné', build:'Build', autoInfo:'Overlay se otevře automaticky při začátku výběru šampionů.', detected:'Automatická detekce zápasu', detectedBody:'NEXUS sleduje místního klienta, fázi hry, výběry šampionů a CS/min bez Riot API key.', legal:'NEXUS není podporován Riot Games. Nečte paměť procesu hry ani nezobrazuje skryté informace.', current:'AKTUÁLNÍ ZÁPAS', noPicks:'Zatím nebyly zjištěny žádné picky.', gameRunning:'Zjištěna aktivní hra', champ:'Šampion', searching:'Hledat šampiony…', noBuild:'OP.GG pro tento dotaz nevrátilo seznam buildu.', selected:'Vybraný šampion', opponent:'Soupeř', unavailableStats:'Statistiky jsou dočasně nedostupné.' },
  de: { overview:'Übersicht', live:'Spielerkennung', meta:'Meta & Builds', settings:'Einstellungen', subtitle:'NEXUS erkennt dein Spiel, bestimmt das Matchup und lädt aktuelle Statistiken aus öffentlichen Quellen.', status:'SPIELSTATUS', patch:'PATCH', noClient:'League of Legends-Client nicht erkannt', noClientDesc:'Starte den LoL-Client. NEXUS verbindet sich automatisch mit dem lokalen Client.', connected:'Client erkannt', phase:'Spielphase', openOverlay:'Overlay öffnen', autoOverlay:'Overlay in der Championauswahl automatisch öffnen', enabled:'Aktiviert', disabled:'Deaktiviert', myTeam:'DEIN TEAM', enemyTeam:'GEGNERISCHES TEAM', matchup:'DEIN MATCHUP', waiting:'Warte auf Champion-Auswahl…', noMatchup:'Dein Matchup erscheint, sobald Picks erkannt wurden.', lane:'LANE', cs:'CS', csm:'CS / MIN', time:'SPIELZEIT', top50:'TOP 50 CHAMPIONS', top:'Top', jungle:'Jungle', mid:'Mid', adc:'ADC', support:'Support', tier:'TIER', win:'SIEGRATE', pick:'PICK-RATE', ban:'BAN-RATE', games:'SPIELE', loading:'Daten werden geladen…', failed:'OP.GG-Statistiken konnten nicht geladen werden.', source:'Datenquelle', refresh:'Statistiken aktualisieren', settingsTitle:'NEXUS-Einstellungen', language:'App-Sprache', region:'Statistikregion', overlayHint:'Ein separates, verschiebbares Fenster über dem Spiel. Ziehe die Titelleiste zum Verschieben.', dataPolicy:'NEXUS nutzt die lokale League-Client-API und Live Client Data API. Kein Riot API Key oder Konto-Login nötig.', noStats:'Keine Daten für diesen Champion / diese Lane zurückgegeben.', sourceInfo:'OP.GG liefert globale Statistiken des aktuellen Patches mit standardmäßigem Rangfilter. U.GG ist eine zusätzliche Build-Quelle.', openUgg:'U.GG öffnen', analysis:'MATCHUP-ANALYSE', unavailable:'Nicht verfügbar', build:'Build', autoInfo:'Das Overlay öffnet sich automatisch beim Start der Championauswahl.', detected:'Automatische Spielerkennung', detectedBody:'NEXUS erkennt den lokalen Client, Spielphase, Champion-Picks und CS/min ohne Riot API Key.', legal:'NEXUS wird nicht von Riot Games unterstützt. Es liest keinen Spielspeicher und zeigt keine versteckten Informationen.', current:'AKTUELLES SPIEL', noPicks:'Noch keine Champion-Picks erkannt.', gameRunning:'Aktives Spiel erkannt', champ:'Champion', searching:'Champions suchen…', noBuild:'OP.GG hat für diese Abfrage keine Build-Liste zurückgegeben.', selected:'Ausgewählter Champion', opponent:'Gegner', unavailableStats:'Statistiken sind vorübergehend nicht verfügbar.' }
} as const

const lanes: Lane[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']
const laneKeys: Record<Lane, 'top'|'jungle'|'mid'|'adc'|'support'> = { TOP:'top', JUNGLE:'jungle', MID:'mid', ADC:'adc', SUPPORT:'support' }

function normaliseChampionName(value: string): string { return value.toLowerCase().replace(/[^a-z0-9]/g, '') }

export default function App() {
  const [page, setPage] = useState<Page>('Overview')
  const [language, setLanguage] = useState<Language>(() => {
    const value = localStorage.getItem('nexus-language')
    return value === 'en' || value === 'cs' || value === 'de' ? value : 'pl'
  })
  const region = 'GLOBAL'
  const [autoOverlay, setAutoOverlay] = useState(() => localStorage.getItem('nexus-auto-overlay') !== 'false')
  const [game, setGame] = useState<NexusGameState | null>(null)
  const [patch, setPatch] = useState('—')
  const [champions, setChampions] = useState<Champion[]>([])
  const [metaLane, setMetaLane] = useState<Lane>('MID')
  const [meta, setMeta] = useState<MetaChampion[]>([])
  const [metaLoading, setMetaLoading] = useState(false)
  const [metaError, setMetaError] = useState(false)
  const [analysis, setAnalysis] = useState<ChampionAnalysis | null>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState(false)
  const [search, setSearch] = useState('')
  const overlayPhase = useRef('')
  const t = dictionary[language]

  useEffect(() => { localStorage.setItem('nexus-language', language) }, [language])
  useEffect(() => { localStorage.setItem('nexus-auto-overlay', String(autoOverlay)) }, [autoOverlay])

  useEffect(() => {
    let cancelled = false
    const unsubscribe = window.nexus.onGameState((state) => setGame(state))
    void window.nexus.getGameState().then((state) => { if (!cancelled) setGame(state) }).catch(() => undefined)
    return () => { cancelled = true; unsubscribe() }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadStaticData() {
      try {
        const versionResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
        if (!versionResponse.ok) throw new Error('versions')
        const versions = await versionResponse.json() as string[]
        const currentPatch = versions[0]
        const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/${currentPatch}/data/en_US/champion.json`)
        if (!response.ok) throw new Error('champions')
        const payload = await response.json() as { data: Record<string, Champion> }
        if (!cancelled) { setPatch(currentPatch); setChampions(Object.values(payload.data).sort((a,b)=>a.name.localeCompare(b.name))) }
      } catch { if (!cancelled) setChampions([]) }
    }
    void loadStaticData()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!autoOverlay || !game?.clientRunning) { overlayPhase.current = ''; return }
    if (game.phase === 'ChampSelect' && overlayPhase.current !== 'ChampSelect') {
      void window.nexus.openGameOverlay({ language, region }).catch(() => undefined)
    }
    if (['None', 'NotDetected', 'Lobby'].includes(game.phase)) overlayPhase.current = ''
    else overlayPhase.current = game.phase
  }, [game?.phase, game?.clientRunning, autoOverlay, language, region])

  const fetchMeta = async (lane: Lane) => {
    setMetaLoading(true); setMetaError(false)
    try { setMeta(await window.nexus.getLaneMeta({ lane, region, patch: patch === '—' ? undefined : patch })) }
    catch { setMeta([]); setMetaError(true) }
    finally { setMetaLoading(false) }
  }
  useEffect(() => { if (page === 'Meta') void fetchMeta(metaLane) }, [page, metaLane, region, patch])

  const championMap = useMemo(() => new Map(champions.map((champion) => [Number(champion.key), champion])), [champions])
  const myChampion = game?.myChampionId ? championMap.get(game.myChampionId) : undefined
  const enemyChampion = game?.enemyChampionId ? championMap.get(game.enemyChampionId) : undefined
  const role: Lane = lanes.includes(game?.myRole as Lane) ? game!.myRole as Lane : metaLane
  const filteredMeta = meta.filter((champion) => champion.name.toLowerCase().includes(search.toLowerCase()))
  const phaseLabel = game?.phase === 'ChampSelect' ? (language === 'pl' ? 'Wybór bohaterów' : 'Champion Select')
    : game?.phase === 'InProgress' ? (language === 'pl' ? 'W trakcie gry' : 'In game') : game?.phase ?? t.unavailable

  useEffect(() => {
    let cancelled = false
    if (!myChampion) { setAnalysis(null); setAnalysisError(false); return }
    setAnalysisLoading(true); setAnalysisError(false)
    void window.nexus.getChampionAnalysis({
      champion: myChampion.name, lane: role, region,
      patch: patch === '—' ? undefined : patch,
      ...(enemyChampion ? { enemy: enemyChampion.name } : {})
    }).then((result) => { if (!cancelled) setAnalysis(result) }).catch(() => {
      if (!cancelled) { setAnalysis(null); setAnalysisError(true) }
    }).finally(() => { if (!cancelled) setAnalysisLoading(false) })
    return () => { cancelled = true }
  }, [myChampion?.name, enemyChampion?.name, role, region, patch])

  const showOverlay = () => void window.nexus.openGameOverlay({ language, region })
  const buildSlug = (myChampion?.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const rolePath = role.toLowerCase()
  const portrait = (id: number) => {
    const champion = championMap.get(id)
    return champion && patch !== '—' ? `https://ddragon.leagueoflegends.com/cdn/${patch}/img/champion/${champion.id}.png` : ''
  }
  const renderTeam = (picks: NexusGameState['myTeam'], title: string, enemy: boolean) => <section className={`panel team-panel ${enemy ? 'enemy' : 'ally'}`}>
    <div className="panel-heading"><h3>{title}</h3><span>{picks.length}/5</span></div>
    <div className="team-picks">{picks.map((pick) => {
      const champion = championMap.get(pick.championId)
      return <div className="team-pick" key={pick.cellId}>
        {champion ? <img src={portrait(pick.championId)} alt="" /> : <div className="pick-placeholder"><Swords size={15}/></div>}
        <div><b>{champion?.name ?? (pick.championId ? '—' : t.waiting)}</b><small>{pick.role || t.unavailable}</small></div>
        {pick.isLocal && <span className="you-tag">YOU</span>}
      </div>
    })}{picks.length === 0 && <div className="empty-picks">{t.noPicks}</div>}</div>
  </section>

  const nav: {id:Page; label:string; icon:typeof LayoutDashboard}[] = [
    {id:'Overview',label:t.overview,icon:LayoutDashboard},{id:'Live Game',label:t.live,icon:Activity},{id:'Meta',label:t.meta,icon:Trophy},{id:'Settings',label:t.settings,icon:Settings}
  ]

  return <div className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Swords size={21}/></div><div><strong>NEXUS</strong><span>LEAGUE COMPANION</span></div></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{nav.map(({id,label,icon:Icon})=><button key={id} className={`nav-item ${page===id?'active':''}`} onClick={()=>setPage(id)}><Icon size={18}/><span>{label}</span>{id==='Live Game'&&game?.clientRunning&&<i className="live-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="riot-status"><span className={`status-dot ${game?.clientRunning?'':'offline'}`}/><div><b>{t.status}</b><small>{game?.clientRunning?t.connected:t.noClient}</small></div></div>
        <div className="version">NEXUS v0.4.0 <span>PREVIEW</span></div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb"><span>NEXUS</span><ChevronRight size={14}/><b>{nav.find(item=>item.id===page)?.label}</b></div>
        <div className="top-actions">
                    <select className="inline-select" aria-label={t.language} value={language} onChange={(e)=>setLanguage(e.target.value as Language)}><option value="pl">Polski</option><option value="en">English</option><option value="cs">Čeština</option><option value="de">Deutsch</option></select>
        </div>
      </header>
      <div className="page-content">
        {page==='Overview' && <>
          <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/>{t.detected.toUpperCase()}</div><h1>Welcome to <em>NEXUS.</em></h1><p>{t.subtitle}</p></div>
            <div className="patch-card"><span className="patch-icon"><Shield size={17}/></span><div><small>{t.patch}</small><b>{patch}</b><span>OP.GG · Data Dragon</span></div><span className={`patch-live ${game?.clientRunning?'is-ready':''}`}>{game?.clientRunning?t.connected:t.noClient}</span></div>
          </section>
          <div className={`game-status-banner ${game?.clientRunning?'running':''}`}><div className="status-orb"><Activity size={20}/></div><div className="game-status-copy"><b>{game?.clientRunning?t.gameRunning:t.noClient}</b><p>{game?.clientRunning?`${t.phase}: ${phaseLabel}`:t.noClientDesc}</p></div><button className="primary-button" onClick={showOverlay}>{t.openOverlay}<Monitor size={15}/></button></div>
          <div className="section-heading"><div><span className="eyebrow">{t.current}</span><h2>{t.matchup}</h2></div><button className="subtle-button" onClick={()=>setPage('Live Game')}>{t.live}<ChevronRight size={14}/></button></div>
          {game?.clientRunning?<div className="team-grid">{renderTeam(game.myTeam,t.myTeam,false)}{renderTeam(game.enemyTeam,t.enemyTeam,true)}</div>:<div className="panel empty-overview"><Activity size={26}/><b>{t.noMatchup}</b><p>{t.detectedBody}</p></div>}
          <div className="info-cards"><div className="panel info-card"><span><Shield size={17}/></span><b>{t.dataPolicy}</b><small>{t.legal}</small></div><div className="panel info-card"><span><BookOpen size={17}/></span><b>{t.source}</b><small>{t.sourceInfo}</small><div className="source-links"><a href="https://www.op.gg" target="_blank" rel="noreferrer">OP.GG <ExternalLink size={12}/></a><a href="https://u.gg/lol/tier-list" target="_blank" rel="noreferrer">U.GG <ExternalLink size={12}/></a></div></div></div>
        </>}
        {page==='Live Game' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line"/>{t.live.toUpperCase()}</div><h1>{t.current}</h1><p className="page-lead">{t.detectedBody}</p>
          <div className={`game-status-banner ${game?.clientRunning?'running':''}`}><div className="status-orb"><Activity size={20}/></div><div className="game-status-copy"><b>{game?.clientRunning?t.connected:t.noClient}</b><p>{t.phase}: {phaseLabel}</p></div><button className="primary-button" onClick={showOverlay}>{t.openOverlay}<Monitor size={15}/></button></div>
          {game?.clientRunning && <>
            {(myChampion||enemyChampion)&&<div className="matchup-hero panel"><div className="matchup-champ">{myChampion&&<img src={portrait(game.myChampionId)} alt=""/>}<div><small>{t.selected}</small><b>{myChampion?.name??'—'}</b><span>{role}</span></div></div><span className="matchup-vs">VS</span><div className="matchup-champ">{enemyChampion&&<img src={portrait(game.enemyChampionId??0)} alt=""/>}<div><small>{t.opponent}</small><b>{enemyChampion?.name??'—'}</b><span>{role}</span></div></div></div>}
            <div className="team-grid">{renderTeam(game.myTeam,t.myTeam,false)}{renderTeam(game.enemyTeam,t.enemyTeam,true)}</div>
            {game.phase==='InProgress'&&<div className="live-metrics"><div className="panel metric-card"><small>{t.cs}</small><b>{game.cs??'—'}</b></div><div className="panel metric-card"><small>{t.csm}</small><b>{game.csPerMinute?.toFixed(1)??'—'}</b></div><div className="panel metric-card"><small>{t.time}</small><b>{game.gameTimeSeconds===null?'—':`${Math.floor(game.gameTimeSeconds/60)}:${String(Math.floor(game.gameTimeSeconds%60)).padStart(2,'0')}`}</b></div></div>}
            <section className="panel matchup-analysis-panel"><div className="panel-heading"><div><span className="eyebrow">{t.analysis}</span><h3>{myChampion?.name??t.waiting} {enemyChampion?`vs ${enemyChampion.name}`:''}</h3></div><div className="source-links"><a href={`https://www.op.gg/lol/champions/${buildSlug}/build/${rolePath}`} target="_blank" rel="noreferrer">OP.GG Build <ExternalLink size={12}/></a><a href={`https://u.gg/lol/champions/${buildSlug}/build/${rolePath}`} target="_blank" rel="noreferrer">U.GG <ExternalLink size={12}/></a></div></div>
              {analysisLoading&&<p>{t.loading}</p>}{analysisError&&<p className="error-text">{t.unavailableStats}</p>}
              {analysis&&<AnalysisDetails analysis={analysis} t={t}/>}
              {!myChampion&&<p>{t.noMatchup}</p>}
            </section>
          </>}
          {!game?.clientRunning&&<div className="panel empty-overview"><Activity size={26}/><b>{t.noClient}</b><p>{t.noClientDesc}</p></div>}
        </section>}
        {page==='Meta' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line"/>{t.source.toUpperCase()}</div><h1>{t.top50}</h1><p className="page-lead">{t.sourceInfo}</p>
          <div className="meta-toolbar"><div className="lane-switch">{lanes.map(lane=><button key={lane} className={metaLane===lane?'selected':''} onClick={()=>setMetaLane(lane)}>{t[laneKeys[lane]]}</button>)}</div><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.searching}/></div><button className="subtle-button" disabled={metaLoading} onClick={()=>void fetchMeta(metaLane)}>{t.refresh}</button></div>
          {metaLoading&&<div className="loading-line"><span className="loading-orb"/>{t.loading}</div>}
          {metaError&&<div className="notice"><div className="notice-icon"><CircleHelp size={17}/></div><div><b>{t.failed}</b><p>{t.sourceInfo}</p><a href="https://u.gg/lol/tier-list" target="_blank" rel="noreferrer">{t.openUgg}</a></div></div>}
          {!metaLoading&&!metaError&&meta.length>0&&<div className="panel meta-table"><div className="meta-table-head"><span>#</span><span>{t.champ}</span><span>{t.tier}</span><span>{t.win}</span><span>{t.pick}</span><span>{t.ban}</span><span>{t.games}</span></div>
            {filteredMeta.map((champion,index)=>{const champ=champions.find(item=>normaliseChampionName(item.name)===normaliseChampionName(champion.name)||normaliseChampionName(item.id)===normaliseChampionName(champion.name));return <div className="meta-table-row" key={champion.name}><b>{index+1}</b><span className="meta-champ-name">{champ&&<img src={`https://ddragon.leagueoflegends.com/cdn/${patch}/img/champion/${champ.id}.png`} alt=""/>}{champ?.name ?? champion.name.replaceAll('_',' ')}</span><span>{champion.tier}</span><b>{champion.winRate===null?'—':`${champion.winRate.toFixed(1)}%`}</b><span>{champion.pickRate===null?'—':`${champion.pickRate.toFixed(1)}%`}</span><span>{champion.banRate===null?'—':`${champion.banRate.toFixed(1)}%`}</span><span>{champion.games===null?'—':champion.games.toLocaleString()}</span></div>})}
          </div>}
          {!metaLoading&&!metaError&&meta.length===0&&<div className="panel empty-overview"><Trophy size={26}/><b>{t.noStats}</b></div>}
          <div className="meta-source-links"><span>{t.source}</span><a href="https://mcp-api.op.gg/mcp" target="_blank" rel="noreferrer">OP.GG MCP <ExternalLink size={12}/></a><a href="https://u.gg/lol/tier-list" target="_blank" rel="noreferrer">U.GG <ExternalLink size={12}/></a></div>
        </section>}
        {page==='Settings' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line"/>{t.settings.toUpperCase()}</div><h1>{t.settingsTitle}</h1><div className="settings-layout">
          <div className="panel settings-card"><div className="settings-card-heading"><span className="settings-icon"><Monitor size={17}/></span><h3>Overlay</h3></div><div className="setting-row"><span><b>{t.autoOverlay}</b><small>{t.autoInfo}</small></span><button className={`toggle-button ${autoOverlay?'selected':''}`} onClick={()=>setAutoOverlay(v=>!v)}>{autoOverlay?t.enabled:t.disabled}</button></div><p>{t.overlayHint}</p></div>
          <div className="panel settings-card"><div className="settings-card-heading"><span className="settings-icon"><Globe2 size={17}/></span><h3>{t.settings}</h3></div><label>{t.language}</label><select className="field" value={language} onChange={e=>setLanguage(e.target.value as Language)}><option value="pl">Polski</option><option value="en">English</option><option value="cs">Čeština</option><option value="de">Deutsch</option></select><div className="setting-row"><span><b>{t.patch}</b><small>Data Dragon</small></span><strong>{patch}</strong></div><div className="setting-row"><span><b>Version</b><small>Desktop app</small></span><strong>0.4.0</strong></div></div>
        </div><div className="notice riot-legal-notice"><div className="notice-icon"><Shield size={17}/></div><div><b>NEXUS · Riot Games</b><p>{t.dataPolicy} {t.legal}</p></div></div></section>}
      </div>
    </main>
  </div>
}

function AnalysisDetails({analysis,t}:{analysis:ChampionAnalysis;t:(typeof dictionary)[Language]}) {
  return <><div className="analysis-stats-grid"><div><small>{t.win}</small><b>{analysis.winRate===null?'—':`${analysis.winRate.toFixed(1)}%`}</b></div><div><small>{t.pick}</small><b>{analysis.pickRate===null?'—':`${analysis.pickRate.toFixed(1)}%`}</b></div><div><small>{t.tier}</small><b>{analysis.tier||'—'}</b></div><div><small>{t.games}</small><b>{analysis.games===null?'—':analysis.games.toLocaleString()}</b></div></div>{analysis.matchupWinRate!==null&&<div className="analysis-matchup-rate"><span>VS WIN RATE</span><b>{analysis.matchupWinRate.toFixed(1)}%</b><small>{analysis.matchupGames===null?'':`${analysis.matchupGames.toLocaleString()} ${t.games}`}</small></div>}{analysis.matchupTip&&<div className="build-data"><b>{t.analysis}</b><p>{analysis.matchupTip}</p>{analysis.playStyle&&<small>{analysis.playStyle}</small>}</div>}<div className="build-data"><b>{t.build}</b><p>{analysis.buildItems.length?analysis.buildItems.join(' · '):t.noBuild}</p></div></>
}
