import { useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bell, BookOpen,
  ChevronDown, ChevronRight, CircleHelp, Crosshair, Download, Flame,
  Gamepad2, LayoutDashboard, Search, Settings, Shield, Swords, Target,
  Trophy, Users, X
} from 'lucide-react'

type Tab = 'Overview' | 'Live Game' | 'Champions' | 'Builds' | 'Match History' | 'Settings'

const nav: { label: Tab; icon: typeof LayoutDashboard }[] = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Live Game', icon: Activity },
  { label: 'Champions', icon: Swords },
  { label: 'Builds', icon: BookOpen },
  { label: 'Match History', icon: BarChart3 },
  { label: 'Settings', icon: Settings }
]

type Champion = { id: string; name: string }

function portrait(id: string, patch: string): string {
  return 'https://ddragon.leagueoflegends.com/cdn/' + patch + '/img/champion/' + id + '.png'
}

function App() {
  const [active, setActive] = useState<Tab>('Overview')
  const [region, setRegion] = useState('EUW')
  const [summoner, setSummoner] = useState('')
  const [search, setSearch] = useState('')
  const [ally, setAlly] = useState('Katarina')
  const [enemy, setEnemy] = useState('Yasuo')
  const [showNotice, setShowNotice] = useState(true)
  const [matchupRequested, setMatchupRequested] = useState(false)
  const [champions, setChampions] = useState<Champion[]>([])
  const [patch, setPatch] = useState('Loading…')
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function loadChampionData() {
      try {
        const versionsResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
        if (!versionsResponse.ok) throw new Error('version list unavailable')
        const versions = await versionsResponse.json() as string[]
        const latest = versions[0]
        const championResponse = await fetch('https://ddragon.leagueoflegends.com/cdn/' + latest + '/data/en_US/champion.json')
        if (!championResponse.ok) throw new Error('champion data unavailable')
        const payload = await championResponse.json() as { data: Record<string, { id: string; name: string }> }
        if (cancelled) return
        setPatch(latest)
        setChampions(Object.values(payload.data).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)))
        setDataError('')
      } catch {
        if (!cancelled) setDataError('Champion data could not be loaded from Data Dragon.')
      }
    }
    void loadChampionData()
    return () => { cancelled = true }
  }, [])
  const [patch, setPatch] = useState('Loading…')

  useEffect(() => {
    let active = true
    fetch('https://ddragon.leagueoflegends.com/api/versions.json')
      .then((response) => { if (!response.ok) throw new Error('version lookup failed'); return response.json() as Promise<string[]> })
      .then((versions) => { if (active && versions[0]) setPatch(versions[0]) })
      .catch(() => { if (active) setPatch('Unavailable') })
    return () => { active = false }
  }, [])

  const championOptions = champions.length ? champions : [{ id: 'Katarina', name: 'Katarina' }, { id: 'Yasuo', name: 'Yasuo' }]
  const filtered = useMemo(
    () => champions.filter((champion) => champion.name.toLowerCase().includes(search.toLowerCase())),
    [champions, search]
  )

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Swords size={21} strokeWidth={2.5} /></div>
          <div><strong>NEXUS</strong><span>LEAGUE COMPANION</span></div>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {nav.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? 'active' : ''}`} onClick={() => setActive(label)}>
              <Icon size={18} /><span>{label}</span>{label === 'Live Game' && <i className="live-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="riot-status"><span className="status-dot" /><div><b>DATA CONNECTION</b><small>Demo mode · API not connected</small></div></div>
          <button className="profile-button"><div className="avatar">N</div><div><b>Summoner profile</b><small>Connect Riot ID</small></div><ChevronDown size={15} /></button>
          <div className="version">NEXUS v0.1.0 <span>PRE-RELEASE</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><b>{active}</b></div>
          <div className="top-actions">
            <div className="region-select"><span className="status-dot" /><select value={region} onChange={(e) => setRegion(e.target.value)}><option>EUW</option><option>EUNE</option><option>NA</option><option>KR</option><option>BR</option><option>JP</option><option>OCE</option></select><ChevronDown size={13} /></div>
            <button className="icon-button" aria-label="Notifications"><Bell size={17} /></button>
            <div className="top-avatar">N</div>
          </div>
        </header>

        <div className="page-content">
          {active === 'Overview' && <>
            <section className="welcome-row">
              <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR COMPETITIVE EDGE</div><h1>Welcome to <em>Nexus.</em></h1><p>Your League of Legends companion. Everything you need to play smarter.</p></div>
              <div className="patch-card"><span className="patch-icon"><Shield size={17} /></span><div><small>GAME DATA</small><b>{patch}</b><span>Data Dragon · static reference</span></div><span className="patch-live">CONNECTED</span></div>
            </section>

            {showNotice && <div className="notice"><div className="notice-icon"><CircleHelp size={18} /></div><div><b>You're exploring the Nexus preview</b><p>Live Riot data, ranked statistics and automatic game detection will become available after API integration. No statistics on this screen are presented as live data.</p></div><button onClick={() => setShowNotice(false)} aria-label="Dismiss"><X size={16} /></button></div>}

            <div className="section-heading"><div><span className="eyebrow">YOUR DASHBOARD</span><h2>Performance overview</h2></div><button className="subtle-button" onClick={() => setActive('Settings')}><Settings size={15} /> Configure Nexus</button></div>
            <div className="stat-grid">
              <StatCard icon={Trophy} label="CURRENT RANK" value="—" detail="Connect your Riot account" />
              <StatCard icon={Target} label="WIN RATE" value="—" detail="Waiting for match history" />
              <StatCard icon={Gamepad2} label="GAMES PLAYED" value="—" detail="No account connected" />
              <StatCard icon={Flame} label="MAIN CHAMPION" value="—" detail="Your most played champion" />
            </div>

            <div className="content-grid">
              <section className="panel recent-panel">
                <div className="panel-heading"><div><span className="eyebrow">YOUR ACTIVITY</span><h3>Recent matches</h3></div><button className="text-button" onClick={() => setActive('Match History')}>View all <ChevronRight size={14} /></button></div>
                <div className="empty-state"><div className="empty-icon"><BarChart3 size={22} /></div><b>Your match history will appear here</b><p>Connect your Riot ID to see match results, performance and detailed game insights.</p><button className="primary-button small" onClick={() => setActive('Settings')}>Connect account <ChevronRight size={15} /></button></div>
              </section>
              <section className="panel quick-panel">
                <div className="panel-heading"><div><span className="eyebrow">QUICK ACCESS</span><h3>Tools & insights</h3></div></div>
                <button className="quick-link" onClick={() => setActive('Live Game')}><span className="quick-icon red"><Activity size={17} /></span><span><b>Live game analysis</b><small>Scout both teams before the match</small></span><ChevronRight size={16} /></button>
                <button className="quick-link" onClick={() => setActive('Champions')}><span className="quick-icon"><Swords size={17} /></span><span><b>Champion explorer</b><small>Browse champions and matchups</small></span><ChevronRight size={16} /></button>
                <button className="quick-link" onClick={() => setActive('Builds')}><span className="quick-icon"><BookOpen size={17} /></span><span><b>Build database</b><small>Runes, items and skill orders</small></span><ChevronRight size={16} /></button>
              </section>
            </div>
          </>}

          {active === 'Live Game' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> DRAFT INTELLIGENCE</div><h1>Champion <em>select.</em></h1><p className="page-lead">Explore a matchup and preview the analysis layout. Live champion select detection requires Riot integration.</p>
            <div className="draft-layout">
              <div className="panel draft-picker">
                <div className="panel-heading"><div><span className="eyebrow">MATCHUP LAB</span><h3>Build your matchup</h3></div><span className="demo-tag">PREVIEW</span></div>
                <div className="pick-columns">
                  <ChampionPicker title="YOUR PICK" value={ally} onChange={(value) => { setAlly(value); setMatchupRequested(false) }} options={championOptions} patch={patch} />
                  <div className="versus">VS</div>
                  <ChampionPicker title="OPPONENT" value={enemy} onChange={(value) => { setEnemy(value); setMatchupRequested(false) }} options={championOptions} patch={patch} />
                </div>
                <div className="draft-footer"><span>Manual matchup preview · Not a live recommendation</span><button className="primary-button" onClick={() => setMatchupRequested(true)}>Analyse matchup <Crosshair size={16} /></button></div>
              </div>
              <div className="panel analysis-panel"><span className="eyebrow">MATCHUP REPORT</span><div className="analysis-placeholder"><Crosshair size={25} /><b>{matchupRequested ? ally + ' vs ' + enemy : 'Matchup insights'}</b><p>{matchupRequested ? 'Matchup selected. Statistical counters and pick recommendations will appear when the approved match-data pipeline is connected. No unsupported win-rate estimate is shown.' : 'Once connected to approved match data, Nexus will compare lane results, champion synergies, counters and recommended picks.'}</p><div className="analysis-points"><span><ArrowUpRight size={14} /> Lane performance</span><span><Users size={14} /> Team synergy</span><span><Target size={14} /> Counter picks</span></div></div></div>
            </div>
          </section>}

          {active === 'Champions' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> CHAMPION DATABASE</div><h1>Champion <em>hub.</em></h1><p className="page-lead">Browse the champion roster using Riot's public Data Dragon assets.</p>
            <div className="toolbar"><div className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search champions..." /></div><span className="result-count">{filtered.length} of {champions.length} champions · Data Dragon</span></div>
            {dataError && <div className="notice"><div className="notice-icon"><CircleHelp size={18} /></div><div><b>Champion data unavailable</b><p>{dataError}</p></div></div>}<div className="champion-grid">{filtered.map((champion) => <button className="champion-tile" key={champion.id} onClick={() => { setAlly(champion.name); setActive('Live Game') }}><img src={portrait(champion.id, patch)} alt="" /><span>{champion.name}</span><ChevronRight size={14} /></button>)}</div>
          </section>}

          {active === 'Builds' && <section className="page-section">
            <div className="eyebrow"><span className="eyebrow-line" /> ITEM & RUNE DATA</div><h1>Build <em>library.</em></h1><p className="page-lead">A home for champion builds, rune pages, skill orders and matchup-specific recommendations.</p>
            <div className="panel coming-panel"><div className="coming-icon"><BookOpen size={24} /></div><h3>Build intelligence is being connected</h3><p>Item and rune definitions can be loaded from Data Dragon. Win rates and recommended builds require a match-data pipeline and a statistically meaningful sample.</p><button className="subtle-button" onClick={() => setActive('Champions')}>Explore champions <ChevronRight size={15} /></button></div>
          </section>}

          {active === 'Match History' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line" /> MATCH ANALYTICS</div><h1>Match <em>history.</em></h1><p className="page-lead">Review your games, trends and performance over time.</p><div className="panel coming-panel"><div className="coming-icon"><BarChart3 size={24} /></div><h3>No match data yet</h3><p>Connect a Riot account and configure an approved API key to load match history securely.</p><button className="subtle-button" onClick={() => setActive('Settings')}>Open settings <ChevronRight size={15} /></button></div></section>}

          {active === 'Settings' && <section className="page-section"><div className="eyebrow"><span className="eyebrow-line" /> PREFERENCES</div><h1>Nexus <em>settings.</em></h1><p className="page-lead">Configure your region and prepare your account connection.</p><div className="settings-layout"><div className="panel settings-card"><h3>Riot account</h3><p>Enter your Riot ID to prepare account lookup. Nexus preview does not send this information anywhere.</p><label>Riot ID</label><input className="field" value={summoner} onChange={(e) => setSummoner(e.target.value)} placeholder="GameName#TAG" /><label>Platform</label><select className="field" value={region} onChange={(e) => setRegion(e.target.value)}><option>EUW</option><option>EUNE</option><option>NA</option><option>KR</option><option>BR</option><option>JP</option><option>OCE</option></select><button className="primary-button" disabled={!summoner.includes('#')}>Save connection <ChevronRight size={15} /></button><small className="field-note">Account lookup will be enabled after Riot API approval. No API key is stored in this preview.</small></div><div className="panel settings-card"><h3>Application</h3><div className="setting-row"><span><b>Application version</b><small>Current installed build</small></span><strong>0.1.0</strong></div><div className="setting-row"><span><b>Data mode</b><small>External game services</small></span><strong className="muted-value">Preview</strong></div><div className="setting-row"><span><b>Region</b><small>Selected platform</small></span><strong>{region}</strong></div></div></div></section>}
        </div>
      </main>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, detail }: { icon: typeof Trophy; label: string; value: string; detail: string }) {
  return <div className="panel stat-card"><div className="stat-top"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{detail}</small></div>
}

function ChampionPicker({ title, value, onChange, options, patch }: { title: string; value: string; onChange: (value: string) => void; options: Champion[]; patch: string }) {
  const selected = options.find((champion) => champion.name === value) ?? options[0]
  return <div className="champion-picker"><label>{title}</label><div className="selected-champion"><img src={portrait(selected.id, patch)} alt="" /><b>{value}</b></div><select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((champion) => <option key={champion.id} value={champion.name}>{champion.name}</option>)}</select></div>
}

export default App