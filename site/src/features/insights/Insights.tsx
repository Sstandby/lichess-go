import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import {
  AtSign, ChartNoAxesCombined, ChartSpline, ChevronDown, Crosshair, Crown, Dna, Flag, GitBranch, Grid3X3,
  History, LoaderCircle, Search, Swords, Timer, TrendingDown, X,
} from 'lucide-preact'
import { Clock } from './Clock'
import { PieceMap } from './PieceMap'
import { Repertoire } from './Repertoire'
import { BlindSpots, Predict } from './Training'
import { Losses, Tilt, Growth, Nemesis, Masters } from './Findings'
import { username } from '../../lichess/username'
import { connect, login } from '../../lichess/connect'
import { request } from '../../lichess/client'
import { loadArchive, sample, type Archive, type Query } from './archive'
import { day, rating, type Report } from './shared'
import { gap, speeds } from './game'
import { rate, winRate } from './style'
import { DNA } from './DNA'
import './insights.css'

const panels = [
  { id: 'dna', name: 'Chess DNA', Icon: Dna, Content: DNA },
  { id: 'openings', name: 'Opening DNA', Icon: GitBranch, Content: Repertoire },
  { id: 'losses', name: 'Turning points', Icon: Flag, Content: Losses },
  { id: 'tilt', name: 'Tilt detector', Icon: TrendingDown, Content: Tilt },
  { id: 'heatmap', name: 'Piece heatmap', Icon: Grid3X3, Content: PieceMap },
  { id: 'clock', name: 'Time management', Icon: Timer, Content: Clock },
  { id: 'nemesis', name: 'Your nemesis', Icon: Swords, Content: Nemesis },
  { id: 'masters', name: 'GM match', Icon: Crown, Content: Masters },
  { id: 'growth', name: 'Progress', Icon: ChartSpline, Content: Growth },
  { id: 'blind', name: 'Blind spots', Icon: Crosshair, Content: BlindSpots },
  { id: 'predict', name: 'Predict a move', Icon: History, Content: Predict },
]

const bands = ['All opponents', 'Within 100 points', 'Stronger (+100)', 'Lower (−100)']

function Reports({ active, show }: { active: string, show: (id: string) => void }) {
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = list.current!
    const button = el.querySelector<HTMLButtonElement>('[aria-pressed=true]')!
    if (el.scrollWidth > el.clientWidth) el.scrollLeft = button.offsetLeft - (el.clientWidth - button.offsetWidth) / 2
  }, [active])
  return <div class="ins-nav">
    <div ref={list} class="ins-reports" role="group" aria-label="Insight reports">
      {panels.map(({ id, name, Icon }) =>
        <button key={id} aria-pressed={active === id} onClick={() => show(id)}><Icon />{name}</button>)}
    </div>
    <label class="ins-all">
      <ChevronDown />
      <select aria-label="Choose a report" value={active} onChange={e => show(e.currentTarget.value)}>
        {panels.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  </div>
}

function Dashboard({ data }: { data: Archive }) {
  const workspace = useRef<HTMLDivElement>(null)
  const [band, setBand] = useState(0)
  const [view, setView] = useState(() => new URLSearchParams(location.hash.split('?')[1]).get('view'))
  const panel = panels.find(item => item.id === view) ?? panels[0]
  const games = data.games.filter(g => {
    const delta = gap(g)
    return !band || delta != null && (band === 1 ? Math.abs(delta) <= 100 : band === 2 ? delta > 100 : delta < -100)
  })
  const report: Report = { player: data.player, demo: data.demo, games, archive: data.games, speed: data.speed, group: bands[band] }
  const stats = [
    ['Games', games.length], ['Win rate', rate(winRate(games))], ['Your avg.', rating(games)],
    ['Opp. avg.', rating(games, true)], ['Analyzed', games.filter(g => g.analyzed).length],
  ]
  function show(id: string) {
    const area = workspace.current!
    if (area.getBoundingClientRect().top < 0) area.scrollIntoView({ block: 'start' })
    setView(id)
    const params = new URLSearchParams(location.hash.split('?')[1])
    params.set('view', id)
    history.replaceState(null, '', '#insights?' + params)
  }
  return <>
    <div class="ins-summary">
      <div>
        <h2>{data.player} {data.demo && <span>Sample archive</span>}</h2>
        <small>{data.speed} · {day(data.games.at(-1)!.start)} – {day(data.games[0].start)}</small>
      </div>
      <label class="ins-select"><select aria-label="Opponent strength" value={band} onChange={e => setBand(+e.currentTarget.value)}>
        {bands.map((v, i) => <option key={i} value={i}>{v}</option>)}
      </select><ChevronDown /></label>
    </div>
    <dl class="ins-kpi">
      {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {!!data.skipped && <p>{data.skipped} incomplete or invalid game scores skipped.</p>}
    <div class="ins-workspace" ref={workspace}>
      <Reports active={panel.id} show={show} />
      <section class="ins-panel" key={panel.id + band} aria-label={panel.name}>
        {games.length ? <panel.Content {...report} /> : <p>No games in this rating range. Try all opponents.</p>}
      </section>
    </div>
    <p class="ins-foot">Only completed standard games. Ratings are from the game export. A dash means there isn’t enough evidence.
      {games.length < 20 && ' This is a small sample. A single game can change the percentages considerably.'}</p>
  </>
}

const limits = [100, 200, 300, 500]

export default function Insights() {
  const params = new URLSearchParams(location.hash.split('?')[1])
  const [player, setPlayer] = useState(params.get('player') ?? '')
  const [speed, setSpeed] = useState(speeds.find(s => s === params.get('speed')) ?? 'blitz')
  const [limit, setLimit] = useState(limits.find(n => n === Number(params.get('limit'))) ?? 200)
  const [older, setOlder] = useState(params.get('older') === '1')
  const [data, setData] = useState<Archive>()
  const [loading, setLoading] = useState<Query>()
  const [count, setCount] = useState(0)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [signing, setSigning] = useState(false)
  const current = useRef<AbortController | null>(null)

  async function analyze(query: Query) {
    if (!query.player) return setError('Enter a Lichess username, @handle or profile URL.')
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    const url = new URLSearchParams(location.hash.split('?')[1])
    if (query.demo) {
      for (const key of ['player', 'speed', 'limit', 'older']) url.delete(key)
    } else {
      url.set('player', query.player)
      url.set('speed', query.speed)
      url.set('limit', String(query.limit))
      if (query.older) url.set('older', '1')
      else url.delete('older')
    }
    history.replaceState(null, '', '#insights' + (url.size ? '?' + url : ''))
    setError('')
    setData(undefined)
    setCount(0)
    setLoading(query)
    try {
      const result = await loadArchive(query, controller.signal, setCount)
      if (!controller.signal.aborted) setData(result)
    } catch (err) {
      if (!controller.signal.aborted) setError((err as Error).message)
      controller.abort()
    } finally {
      if (current.current === controller) setLoading(undefined)
    }
  }

  useEffect(() => {
    let active = true
    async function start() {
      const authError = await login
      if (!active) return
      if (authError) setError(authError)
      else void analyze(player ? { player: username(player), speed, limit, older } : sample)
      try {
        const signedIn = await request<boolean>('connected')
        if (active) setConnected(signedIn)
      } catch {
        // The bundled example works without loading the SDK.
      }
    }
    void start()
    return () => { active = false; current.current?.abort() }
  }, [])

  async function authorize() {
    setSigning(true)
    try {
      if (!connected) await connect(username(player), speed, limit, older)
      else await request('disconnect')
    } catch {
      setError(connected ? 'Disconnected locally. Check your app permissions on Lichess.' : 'Unable to start sign-in. Allow session storage and try again.')
    } finally {
      setSigning(false)
      setConnected(false)
    }
  }

  return <div class="insights">
    <form onSubmit={e => { e.preventDefault(); void analyze({ player: username(player), speed, limit, older }) }}>
      <label class="ins-player"><AtSign />
        <input aria-label="Lichess username" value={player} placeholder="Lichess username" spellcheck={false} autoComplete="off"
          onInput={e => setPlayer(e.currentTarget.value)} />
      </label>
      <label class="ins-select"><select aria-label="Time control" value={speed} onChange={e => setSpeed(e.currentTarget.value)}>
        {speeds.map(s => <option key={s} value={s}>{s === 'ultraBullet' ? 'UltraBullet' : s[0].toUpperCase() + s.slice(1)}</option>)}
      </select><ChevronDown /></label>
      <label class="ins-select"><select aria-label="Game limit" value={limit} onChange={e => setLimit(+e.currentTarget.value)}>
        {limits.map(n => <option value={n} key={n}>{n} games</option>)}
      </select><ChevronDown /></label>
      <button class="primary" type="submit" disabled={!player.trim() || signing}><Search />Analyze</button>
    </form>
    <div class="ins-links">
      <button onClick={() => void analyze(sample)} disabled={loading?.demo}><ChartNoAxesCombined />Try sample</button>
      <label><input type="checkbox" checked={older} onChange={e => setOlder(e.currentTarget.checked)} />Games older than 90 days</label>
      <button disabled={signing || !!loading && !loading.demo} onClick={authorize}>
        {connected ? 'Disconnect Lichess' : 'Sign in with Lichess'}</button>
    </div>
    {error && <p role="alert">{error} {!connected && 'Some exports require sign-in. You can also try the sample.'}</p>}
    {loading && <div class="ins-loading" role="status"><LoaderCircle class="spin" />
      <div>Replaying {loading.demo ? 'sample games' : loading.player + '’s games'} · {count} / {loading.limit}
        <progress max={loading.limit} value={count}/></div>
      <button class="icon" aria-label="Cancel analysis" onClick={() => current.current?.abort()}><X /></button>
    </div>}
    {data && <Dashboard data={data} />}
  </div>
}
