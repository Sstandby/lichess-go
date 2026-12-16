import { useMemo, useState } from 'preact/hooks'
import { ArrowUpRight, ChevronDown, History, LoaderCircle, Pause, Play, RotateCw, Search, Trophy } from 'lucide-preact'
import type { Win } from './api'
import { byTitle, number, type Opponent } from './history'
import { useTitledWins } from './useTitledWins'
import './titled.css'

const date = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' })

function Victory({ win }: { win: Win }) {
  return <a class="victory" href={`https://lichess.org/${win.gameId}/${win.color}`} target="_blank" rel="noreferrer">
    <span class="side"><i class={win.color} />{win.color}</span>
    <span class="perf">{win.perf} · {win.rated ? 'Rated' : 'Casual'}</span>
    <span class="opening-name">{win.opening || '—'}</span>
    <span>{win.rating ? `vs. ${win.rating}` : '—'}</span>
    <span>{date.format(win.createdAt)} <ArrowUpRight /></span>
  </a>
}

function OpponentRow({ opponent, maximum }: { opponent: Opponent, maximum: number }) {
  const { id, name, title, games } = opponent
  const [expanded, setExpanded] = useState(false)
  const [limit, setLimit] = useState(10)
  return <div class="rival">
    <div class="rival-grid">
      <a href={`https://lichess.org/@/${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" class="rival-name">
        <span class="chess-title">{title}</span><span>{name}</span><ArrowUpRight />
      </a>
      <div class="win-count"><span>{number(games.length)}</span>
        <div><i style={{ width: `${games.length / maximum * 100}%` }} /></div>
      </div>
      <span class="latest">{date.format(games[0].createdAt)}</span>
      <button class="expand" aria-label={`Games against ${name}`} aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>Games <ChevronDown /></button>
    </div>
    {expanded && <div class="victories">
      {games.slice(0, limit).map(game => <Victory key={game.gameId} win={game} />)}
      {limit < games.length && <button class="more" onClick={() => setLimit(limit + 10)}>Show more games</button>}
    </div>}
  </div>
}

const colors = ['var(--accent)', 'var(--gold)', 'var(--win)', 'var(--loss)', '#a18ad9', '#739ccf', '#c17eaa']

function TitleChart({ rows, selected, onSelect }: {
  rows: ReturnType<typeof byTitle>
  selected: string
  onSelect: (title: string) => void
}) {
  return <div class="titles-chart" role="group" aria-label="Wins by title">
    <div class="title-segments" aria-hidden="true">
      {rows.map(({ title, wins }, i) => <i key={title}
        style={{ flexGrow: wins, background: colors[i % colors.length] }}
        data-muted={!!selected && selected !== title} />)}
    </div>
    <div class="title-key">
      <span>Wins by title</span>
      {rows.map(({ title, wins }, i) => <button key={title} aria-pressed={selected === title}
        aria-label={`${title}, ${number(wins)} ${wins === 1 ? 'win' : 'wins'}`}
        onClick={() => onSelect(selected === title ? '' : title)}>
        <i style={{ background: colors[i % colors.length] }} />{title} <strong>{number(wins)}</strong>
      </button>)}
    </div>
  </div>
}

function Opponents({ players }: { players: Opponent[] }) {
  const [filter, setFilter] = useState('')
  const [title, setTitle] = useState('')
  const [limit, setLimit] = useState(10)
  const titles = useMemo(() => byTitle(players), [players])

  function chooseTitle(value: string) {
    setTitle(value)
    setLimit(10)
  }

  const matches = players.filter(player => (!title || player.title === title) &&
    player.name.toLowerCase().includes(filter.trim().toLowerCase()))

  return <>
    <TitleChart rows={titles} selected={title} onSelect={chooseTitle} />
    <div class="opponent-filters">
      <label><Search /><input type="search" aria-label="Filter opponents" placeholder="Filter opponents…"
        value={filter} onInput={e => { setFilter(e.currentTarget.value); setLimit(10) }} /></label>
      <label>
        <select value={title} aria-label="Filter by title" onChange={e => chooseTitle(e.currentTarget.value)}>
          <option value="">All titles</option>
          {titles.map(t => <option key={t.title} value={t.title}>{t.title} ({number(t.opponents)})</option>)}
        </select>
        <ChevronDown />
      </label>
    </div>
    {matches.length === 0 ? <p class="message">No opponents match these filters.</p> : <>
      <div class="rival-grid rival-head">
        <span>Opponent</span><span>Wins</span><span class="latest">Last win</span><span>Replay</span>
      </div>
      {matches.slice(0, limit).map(opponent =>
        <OpponentRow key={opponent.id} opponent={opponent} maximum={matches[0].games.length} />)}
      {limit < matches.length && <button class="more" onClick={() => setLimit(limit + 10)}>Show more opponents <ChevronDown /></button>}
    </>}
  </>
}

export function TitledWins({ player }: { player: string }) {
  const { players, winCount, checked, status, error, scan, pause, canResume } = useTitledWins(player)
  const running = status === 'scanning'
  const scope = { scanning: 'Scanning', complete: 'Full history', paused: 'Paused', recent: 'Latest games', error: 'Incomplete' }[status]
  return <section class="titled panel" aria-label="Wins against titled players">
    <div class="titled-heading">
      <div>
        <h2><Trophy />Wins against titled players</h2>
        {checked > 0 || status === 'complete' ? <p>
          <strong>{number(players.length)}</strong> {players.length === 1 ? 'opponent' : 'opponents'} · <strong>{number(winCount)}</strong> {winCount === 1 ? 'win' : 'wins'}
        </p> : error ? <p role="alert">{error}</p>
          : <p>{running ? 'Checking the latest 100 games…' : 'No games checked yet.'}</p>}
      </div>
      <div class="scan">
        {(!error || checked > 0) &&
          <span role="status">{running && <LoaderCircle class="spin" />}{scope} · {number(checked)} checked</span>}
        {running ? <button class="secondary" onClick={pause}><Pause />Pause</button>
          : status !== 'complete' && <button class="secondary" onClick={scan}>
            {status === 'recent' ? <><History />Scan full history</> :
              canResume ? <><Play />Resume scan</> : <><RotateCw />Retry</>}
          </button>}
      </div>
    </div>
    {error && checked > 0 && <p role="alert">{error}</p>}
    {players.length > 0 ? <Opponents players={players} />
      : !running && !error && checked > 0 && <p class="message">No wins against titled players in {number(checked)} games checked.</p>}
    {checked > 0 && <p class="history-note">Titles come from the Lichess export and may have changed since the game. Includes LM and excludes bots.</p>}
  </section>
}
