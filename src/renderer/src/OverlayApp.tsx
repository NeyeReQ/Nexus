import { useEffect, useState } from 'react'
import { Activity, BookOpen, Shield, Sparkles, Swords, X } from 'lucide-react'
import { ddragonLocales, t, type Language } from './i18n'

type ChampionDetail = {
  id: string
  name: string
  title: string
  blurb: string
  lore: string
  image: { full: string }
  info: { attack: number; defense: number; magic: number; difficulty: number }
  stats: {
    hp: number
    hpperlevel: number
    mp: number
    mpperlevel: number
    movespeed: number
    armor: number
    armorperlevel: number
    spellblock: number
    spellblockperlevel: number
    attackrange: number
    attackdamage: number
    attackdamageperlevel: number
    attackspeed: number
    attackspeedperlevel: number
  }
  passive: { name: string; description: string; image: { full: string } }
  spells: Array<{ id: string; name: string; description: string; image: { full: string }; cooldown: number[] }>
}

function cleanDescription(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function validLanguage(value: string | null): Language {
  return value === 'en' || value === 'cs' || value === 'de' ? value : 'pl'
}

export default function OverlayApp() {
  const params = new URLSearchParams(window.location.search)
  const championId = params.get('champion') || 'Ahri'
  const language = validLanguage(params.get('language'))
  const role = params.get('role') || 'MID'
  const [patch, setPatch] = useState(params.get('patch') || '')
  const [champion, setChampion] = useState<ChampionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const tr = (key: 'overlayStaticTitle' | 'overlayStats' | 'overlayAttack' | 'overlayDefense' | 'overlayMagic' | 'overlayDifficulty' | 'overlayAbilities' | 'overlayPassive' | 'overlayLore' | 'overlayPatch' | 'overlayPolicyNote' | 'overlayLoading' | 'overlayError' | 'overlayClose' | 'openUgg' | 'riotLegalNotice') => t(language, key)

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

  useEffect(() => {
    let cancelled = false
    async function loadChampion() {
      setLoading(true)
      setError(false)
      try {
        let version = patch
        if (!version) {
          const versionsResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
          if (!versionsResponse.ok) throw new Error('version_list')
          const versions = await versionsResponse.json() as string[]
          version = versions[0]
          if (!cancelled) setPatch(version)
        }
        const locale = ddragonLocales[language]
        const response = await fetch(
          `https://ddragon.leagueoflegends.com/cdn/${version}/data/${locale}/champion/${encodeURIComponent(championId)}.json`
        )
        if (!response.ok) throw new Error('champion_data')
        const payload = await response.json() as { data: Record<string, ChampionDetail> }
        if (!cancelled) setChampion(Object.values(payload.data)[0] ?? null)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadChampion()
    return () => { cancelled = true }
  }, [championId, language])

  const rating = (value: number) => '▰'.repeat(Math.max(0, Math.min(5, value))) + '▱'.repeat(5 - Math.max(0, Math.min(5, value)))
  const imageBase = patch ? `https://ddragon.leagueoflegends.com/cdn/${patch}/img/` : ''
  const rolePath: Record<string, string> = { TOP: 'top', JUNGLE: 'jungle', MID: 'mid', ADC: 'adc', SUPPORT: 'support' }
  const championSlug = championId.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  return (
    <main className="overlay-shell">
      <header className="overlay-header">
        <div className="overlay-brand">
          <span className="overlay-brand-mark"><Swords size={16} /></span>
          <div><b>NEXUS</b><small>{tr('overlayStaticTitle')}</small></div>
        </div>
        <div className="overlay-window-actions">
          <span className="overlay-status"><i /> {tr('overlayPatch')} {patch || '—'}</span>
          <button onClick={() => void window.nexus.closeOverlay()} aria-label={tr('overlayClose')} title={tr('overlayClose')}><X size={16} /></button>
        </div>
      </header>

      {loading && <div className="overlay-message"><span className="loading-orb" /> {tr('overlayLoading')}</div>}
      {error && <div className="overlay-message overlay-error"><Shield size={22} /> {tr('overlayError')}</div>}

      {!loading && !error && champion && <>
        <div className="overlay-scroll">
          <section className="overlay-champion-hero">
            <img src={imageBase + 'champion/' + champion.image.full} alt="" />
            <div className="overlay-champion-heading">
              <span className="overlay-role">{role}</span>
              <h1>{champion.name}</h1>
              <p>{champion.title}</p>
            </div>
          </section>

          <section className="overlay-section">
            <div className="overlay-section-title"><Activity size={14} /> {tr('overlayStats')}</div>
            <div className="overlay-rating-grid">
              {[
                [tr('overlayAttack'), champion.info.attack],
                [tr('overlayDefense'), champion.info.defense],
                [tr('overlayMagic'), champion.info.magic],
                [tr('overlayDifficulty'), champion.info.difficulty]
              ].map(([label, value]) => <div className="overlay-rating" key={String(label)}>
                <span>{label}</span><b>{rating(Number(value))}</b>
              </div>)}
            </div>
            <div className="overlay-stat-pills">
              <span>HP <b>{champion.stats.hp}</b></span>
              <span>AD <b>{champion.stats.attackdamage}</b></span>
              <span>ARM <b>{champion.stats.armor}</b></span>
              <span>MR <b>{champion.stats.spellblock}</b></span>
              <span>MS <b>{champion.stats.movespeed}</b></span>
            </div>
          </section>

          <section className="overlay-section">
            <div className="overlay-section-title"><Sparkles size={14} /> {tr('overlayAbilities')}</div>
            <article className="overlay-ability">
              <img src={imageBase + 'passive/' + champion.passive.image.full} alt="" />
              <div><small>{tr('overlayPassive')}</small><b>{champion.passive.name}</b><p>{cleanDescription(champion.passive.description)}</p></div>
            </article>
            {champion.spells.map((spell, index) => <article className="overlay-ability" key={spell.id}>
              <img src={imageBase + 'spell/' + spell.image.full} alt="" />
              <div><small>{['Q', 'W', 'E', 'R'][index] || '•'}</small><b>{spell.name}</b><p>{cleanDescription(spell.description)}</p></div>
            </article>)}
          </section>

          <section className="overlay-section overlay-lore">
            <div className="overlay-section-title"><BookOpen size={14} /> {tr('overlayLore')}</div>
            <p>{cleanDescription(champion.blurb || champion.lore)}</p>
            <a className="overlay-ugg-link" href={`https://u.gg/lol/champions/${championSlug}/build/${rolePath[role] || 'mid'}`} target="_blank" rel="noreferrer"><BookOpen size={13} /> {tr('openUgg')}</a>
          </section>
        </div>
        <footer className="overlay-footer">{tr('overlayPolicyNote')} · {tr('riotLegalNotice')}</footer>
      </>}
    </main>
  )
}
