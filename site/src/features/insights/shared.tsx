import { useState } from 'preact/hooks'
import { ArrowUpRight } from 'lucide-preact'
import { gameURL, type GameInfo, type MoveLabel, label } from './game'
import type { Reviews } from './brilliance/analysis'
import type { Summary } from './summary'
import { mean } from './style'

export interface Report {
  player: string
  demo?: boolean
  all: boolean
  games: Summary[]
  archive: Summary[]
  speed: string
  group: string
  reviews: Reviews
  show: (view: string) => void
}

export const fmt = (n?: number, suffix = '', decimals = 1) => n == null ? '—' : n.toFixed(decimals) + suffix
export const day = (t: number) => t ? new Date(t).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Unknown date'
export const rating = (games: Summary[], opponent = false) => fmt(mean(games.map(g => opponent ? g.opponentRating : g.rating)), '', 0)
export const nameOf = (g: GameInfo) => `${day(g.start)} · ${g.opponent} · ${g.result}`

export function Meter({ value }: { value?: number }) {
  return <span class="ins-meter"><i style={{ width: (value ?? 0) + '%' }} /></span>
}

export function Readings({ rows }: { rows: [string, string, string][] }) {
  return <dl class="ins-readings">{rows.map(([name, value, context]) =>
    <div key={name}><dt>{name}</dt><dd>{value}</dd><small>{context}</small></div>)}</dl>
}

export function GameList({ entries }: { entries: { game: GameInfo, move?: MoveLabel }[] }) {
  const [limit, setLimit] = useState(6)
  return <div class="ins-list">
    {entries.slice(0, limit).map(({ game: g, move: m }) =>
      <a key={g.id} href={gameURL(g, m?.ply ?? 0)} target="_blank" rel="noreferrer">
        <span><b>{g.opponent}</b> {g.opponentRating}<small>{day(g.start)} · {g.color} · {g.result}</small></span>
        <span>{m ? label(m) : g.opening?.name}</span><ArrowUpRight />
      </a>)}
    {entries.length > limit && <button onClick={() => setLimit(limit + 12)}>Show more ({entries.length - limit})</button>}
  </div>
}
