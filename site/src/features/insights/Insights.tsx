import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import {
  AtSign, ChartNoAxesCombined, ChartSpline, ChessKnight, ChevronDown, Crosshair, Crown, Dna, Flag, Gem, GitBranch, Grid3X3,
  History, Infinity as Unlimited, LoaderCircle, ScanSearch, Search, Swords, Timer, TrendingDown, X,
} from 'lucide-preact'
import { Clock } from './Clock'
import { PieceMap } from './PieceMap'
import { Repertoire } from './Repertoire'
import { BlindSpots, Predict } from './Training'
import { Losses, Tilt, Growth, Nemesis, Masters } from './Findings'
import { username } from '../../lichess/username'
import { connect, login } from '../../lichess/connect'
import { request } from '../../lichess/client'
import { gameLimit, limits, loadArchive, sample, type Archive, type Progress, type Query } from './archive'
import { day, rating, type Report } from './shared'
import { gap, speeds } from './game'
import { rate, winRate } from './style'
import { BrilliantMoves } from './brilliance/BrilliantMoves'
import type { Reviews } from './brilliance/analysis'
import { Personality } from './personality/Personality'
import { DNA } from './DNA'
import { Weaknesses } from './weaknesses/Weaknesses'
import './insights.css'

const panels = [
  { id: 'dna', name: 'Chess DNA', Icon: Dna, Content: DNA },
  { id: 'personality', name: 'Chess personality', Icon: ChessKnight, Content: Personality },
  { id: 'brilliants', name: 'Brilliant moves', Icon: Gem, Content: BrilliantMoves },
  { id: 'weaknesses', name: 'Weaknesses', Icon: ScanSearch, Content: Weaknesses },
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

const speedName = (speed: string) => speed === 'all' ? 'All time controls'
  : speed === 'ultraBullet' ? 'UltraBullet' : speed[0].toUpperCase() + speed.slice(1)

const bands = ['All opponents', 'Within 100 points', 'Stronger (+100)', 'Lower (−100)']

function Reports({ active, show }: { active: string, show: (id: string) => void }) {
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = list.current!
    const button = el.querySelector<HTMLButtonElement>('[aria-pressed=true]')!
    const center = () => {
      if (el.scrollWidth > el.clientWidth) el.scrollLeft = button.offsetLeft - (el.clientWidth - button.offsetWidth) / 2
    }
    center()
    const resize = new ResizeObserver(center)
    resize.observe(el)
    return () => resize.disconnect()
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
  const counts = useMemo(() => {
    const totals = new Map<string, number>()
    for (const game of data.games) totals.set(game.speed, (totals.get(game.speed) ?? 0) + 1)
    return totals
  }, [data])
  const [speed, setSpeed] = useState(counts.size === 1 ? data.games[0].speed : data.speed)
  const archive = useMemo(() => speed === data.speed ? data.games : data.games.filter(g => g.speed === speed), [data, speed])
  const [view, setView] = useState(() => new URLSearchParams(location.hash.split('?')[1]).get('view'))
  const panel = panels.find(item => item.id === view) ?? panels[0]
  const games = useMemo(() => !band ? archive : archive.filter(g => {
    const delta = gap(g)
    return delta != null && (band === 1 ? Math.abs(delta) <= 100 : band === 2 ? delta > 100 : delta < -100)
  }), [archive, band])
  const reviews = useMemo<Reviews>(() => new Map(), [data])
  const report: Report = { reviews, show, player: data.player, demo: data.demo, all: data.limit === 'all', games, archive, speed, group: bands[band] }
  const stats = useMemo(() => [
    ['Games', games.length], ['Win rate', rate(winRate(games))], ['Your avg.', rating(games)],
    ['Opp. avg.', rating(games, true)], ['Analyzed', games.filter(g => g.analyzed).length],
  ], [games])
  function show(id: string) {
    const area = workspace.current!
    if (area.getBoundingClientRect().top < 0) area.scrollIntoView({ block: 'start' })
    setView(id)
    const params = new URLSearchParams(location.hash.split('?')[1])
    params.set('view', id)
    history.replaceState(null, '', '#insights?' + params)
  }
  return <>
    {data.partial && <p class="ins-partial" role="alert"><b>Partial history</b> · {data.partial} Showing {data.games.length} {data.games.length === 1 ? 'game' : 'games'}.</p>}
    <div class="ins-summary">
      <div>
        <h2>{data.player} {data.demo && <span>Sample archive</span>}</h2>
        <small>{speedName(speed)} · {day(archive.at(-1)!.start)} – {day(archive[0].start)}</small>
      </div>
      <label class="ins-select"><select aria-label="Opponent strength" value={band} onChange={e => setBand(+e.currentTarget.value)}>
        {bands.map((v, i) => <option key={i} value={i}>{v}</option>)}
      </select><ChevronDown /></label>
    </div>
    {data.speed === 'all' && counts.size > 1 && <div class="ins-controls" role="group" aria-label="Report time control">
      {['all', ...speeds.filter(s => counts.has(s))].map(s =>
        <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>
          {s === 'all' ? 'All' : speedName(s)}<span>{s === 'all' ? data.games.length : counts.get(s)}</span>
        </button>)}
    </div>}
    <dl class="ins-kpi">
      {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {!!data.skipped && <p>{data.skipped} incomplete or invalid game scores skipped.</p>}
    <div class="ins-workspace" ref={workspace}>
      <Reports active={panel.id} show={show} />
      <section class="ins-panel" key={panel.id + band + speed} aria-label={panel.name}>
        {games.length ? <panel.Content {...report} /> : <p>No games in this rating range. Try all opponents.</p>}
      </section>
    </div>
    <p class="ins-foot">Only completed standard games. Ratings are from the game export. A dash means there isn’t enough evidence.
      {speed === 'all' && ' Averages combine time controls. Select a time control above to view each rating pool separately.'}
      {games.length < 20 && ' This is a small sample. A single game can change the percentages considerably.'}</p>
  </>
}

const emptyProgress = { processed: 0, usable: 0 }
const controls = [...speeds, 'all']

export default function Insights() {
  const params = new URLSearchParams(location.hash.split('?')[1])
  const [player, setPlayer] = useState(params.get('player') ?? '')
  const [speed, setSpeed] = useState(controls.find(s => s === params.get('speed')) ?? 'blitz')
  const [limit, setLimit] = useState(gameLimit(params.get('limit')))
  const [older, setOlder] = useState(params.get('older') === '1')
  const [data, setData] = useState<Archive>()
  const [loading, setLoading] = useState<Query>()
  const [progress, setProgress] = useState<Progress>(emptyProgress)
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
      if (url.has('player')) {
        for (const key of ['player', 'speed', 'limit', 'older']) url.delete(key)
      }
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
    setProgress(emptyProgress)
    setLoading(query)
    try {
      const result = await loadArchive(query, controller.signal, setProgress)
      if (current.current === controller) setData(result)
    } catch (err) {
      if (!controller.signal.aborted) setError((err as Error).message)
      controller.abort()
    } finally {
      if (current.current === controller) {
        current.current = null
        setLoading(undefined)
      }
    }
  }

  useEffect(() => {
    let active = true
    async function start() {
      const authError = await login
      if (!active) return
      if (authError) return setError(authError)
      if (login) {
        const signedIn = await request<boolean>('connected')
        if (!active) return
        setConnected(signedIn)
      }
      void analyze(player ? { player: username(player), speed, limit, older } : sample)
    }
    void start()
    return () => { active = false; current.current?.abort(); current.current = null }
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

  const showScope = limit === 'all' && !loading &&
    (data?.limit !== 'all' || data.player !== username(player) || data.speed !== speed || data.older !== older)
  return <div class="insights">
    <form onSubmit={e => { e.preventDefault(); void analyze({ player: username(player), speed, limit, older }) }}>
      <label class="ins-player"><AtSign />
        <input aria-label="Lichess username" value={player} placeholder="Lichess username" spellcheck={false} autoComplete="off"
          onInput={e => setPlayer(e.currentTarget.value)} />
      </label>
      <label class="ins-select"><select aria-label="Time control" value={speed} onChange={e => setSpeed(e.currentTarget.value)}>
        {controls.map(s => <option key={s} value={s}>{speedName(s)}</option>)}
      </select><ChevronDown /></label>
      <label class="ins-select"><select aria-label="Game limit" value={limit} onChange={e => setLimit(gameLimit(e.currentTarget.value))}>
        {limits.map(n => <option value={n} key={n}>{n === 'all' ? 'All games' : n + ' games'}</option>)}
      </select><ChevronDown /></label>
      <button class="primary" type="submit" disabled={!player.trim() || signing || !!loading && !loading.demo}><Search />Analyze</button>
    </form>
    <div class="ins-links">
      <button onClick={() => void analyze(sample)} disabled={loading?.demo}><ChartNoAxesCombined />Try sample</button>
      <label><input type="checkbox" checked={older} onChange={e => setOlder(e.currentTarget.checked)} />Games older than 90 days</label>
      <button disabled={signing || !!loading && !loading.demo} onClick={authorize}>
        {connected ? 'Disconnect Lichess' : 'Sign in with Lichess'}</button>
    </div>
    {showScope && <div class="ins-scope">
      <Unlimited /><span>All completed {speed === 'all' ? 'standard' : speedName(speed)} games{older ? ' older than 90 days' : ''}.
        Large histories can take a while. You can stop early and keep the games already processed.</span>
    </div>}
    {error && <p role="alert">{error} {!connected && 'Some exports require sign-in. You can also try the sample.'}</p>}
    {loading && <div class="ins-loading">
      <LoaderCircle class="spin" />
      <div role="status">
        {loading.limit === 'all' ? <>
          <b>{progress.usable.toLocaleString('en')} {progress.usable === 1 ? 'game' : 'games'} ready</b>
          <small>{loading.player} · {speedName(loading.speed)}{progress.oldest && ` · Back to ${day(progress.oldest)}`}</small>
        </> : <>
          Replaying {loading.demo ? 'sample games' : loading.player + '’s games'} · {progress.processed} / {loading.limit}
          <progress max={loading.limit} value={progress.processed} />
        </>}
      </div>
      {loading.limit === 'all' && progress.usable > 0 &&
        <button class="secondary" onClick={() => current.current?.abort('use-results')}>Use results so far</button>}
      <button class="icon" aria-label="Cancel analysis" onClick={() => current.current?.abort()}><X /></button>
    </div>}
    {data && <Dashboard data={data} />}
  </div>
}
