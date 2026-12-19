import { useState } from 'preact/hooks'
import { ChevronDown } from 'lucide-preact'
import { type Piece, pieces } from './game'
import { fmt, Readings, type Report } from './shared'
import { castles, habits, heat, mean, pct, rate } from './style'
import peers from './peers.json'

const modes = { moves: 'Destinations', lost: 'Lost pieces', last: 'Last move' }

function MapBoard({ name, counts, active, select }: {
  name: string, counts: Partial<Record<string, number>>, active: string, select: (s: string) => void
}) {
  const total = Object.values(counts).reduce<number>((a, b) => a + (b ?? 0), 0)
  return <div>
    <div class="ins-heading"><h3>{name}</h3><small>{total} events</small></div>
    <div class="ins-heat" role="group" aria-label={name}>
      {Array.from({ length: 64 }, (_, i) => {
        const file = 'abcdefgh'[i % 8]
        const rank = 8 - Math.floor(i / 8)
        const square = file + rank
        const n = counts[square] ?? 0
        const intensity = total ? Math.min(1, Math.sqrt(n / total * 8)) : 0
        return <button key={square} aria-label={`${square}, ${n} of ${total}`}
          aria-pressed={square === active} onClick={() => select(square)} onFocus={() => select(square)}
          onPointerEnter={e => { if (e.pointerType === 'mouse') select(square) }}
          style={{ '--fill': intensity * 100 + '%', '--shade': (rank + i % 8) % 2 ? 'var(--surface)' : 'var(--control)' }}>
          {i % 8 === 0 && <sub>{rank}</sub>}{i >= 56 && <sup>{file}</sup>}
          {n > 0 && <i style={{ opacity: Math.min(1, n / total * 30) }} />}
        </button>
      })}
    </div>
    <p class="ins-count"><b>{active}</b> {counts[active] ?? 0} of {total} · {fmt(total ? 100 * (counts[active] ?? 0) / total : undefined, '%')}</p>
  </div>
}

export function PieceMap({ games, speed, player }: Report) {
  const [piece, setPiece] = useState<Piece>('n')
  const [mode, setMode] = useState<keyof typeof modes>('moves')
  const [selected, setSelected] = useState('')
  const counts = heat(games, piece, mode)
  const active = selected || Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 'd4'
  const reference = mode === 'moves' && peers.find(p => p.speed === speed)
  const { bishop, castled, attacks, kingside, ranking, queens } = habits(games)
  const short = castled.filter(m => castles(m) && !m.san.startsWith('O-O-O')).length
  return <>
    <h2>Piece heatmap</h2>
    <p>Choose a piece, then point to a square to compare frequencies. Both colors use White’s perspective.</p>
    <div class="ins-tools">
      <div class="ins-pieces">{(Object.keys(pieces) as Piece[]).map(p =>
        <button key={p} aria-label={pieces[p]} title={pieces[p]} aria-pressed={piece === p} onClick={() => { setPiece(p); setSelected('') }}>
          <img src={`./pieces/gioco/w${p.toUpperCase()}.svg`} alt="" />
        </button>)}</div>
      <label class="ins-select"><select aria-label="Map events" value={mode} onChange={e => {
        setMode(e.currentTarget.value as keyof typeof modes)
        setSelected('')
      }}>
        {Object.entries(modes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select><ChevronDown /></label>
    </div>
    <div class="ins-maps">
      <MapBoard name={player} counts={counts} active={active} select={setSelected} />
      {reference && <MapBoard name="1950–2050" counts={reference.maps[piece]} active={active} select={setSelected} />}
    </div>
    {reference ? <small>Same color scale · {reference.games} {speed} players, one game each from the January 2025 Lichess archive.</small>
      : <small>{mode === 'lost' ? 'Squares where the opponent took this piece.' : mode === 'last'
        ? 'The final destination of this piece type in each game.' : 'No reference sample for this speed.'}</small>}
    <Readings rows={[
      ['First bishop move', fmt(mean(bishop.map(m => Math.ceil(m.ply / 2)))), `Average move number · ${bishop.length} games`],
      ['Queen moves', fmt(queens / games.length), 'Per game in the first ten moves'],
      ['Kingside pressure', rate(pct(kingside, attacks.length)), `${kingside} of ${attacks.length} flank checks or captures on f–h`],
      ['Castling', fmt(mean(castled.map(m => Math.ceil(m.ply / 2)))), `Average move · ${short} short · ${castled.length - short} long · ${games.length - castled.length} neither`],
    ]} />
    <h3>Exchanges you initiated</h3>
    <p>Captures immediately followed by a recapture on the same square.</p>
    <div class="ins-chips">{ranking.map(({ piece, n }) => <span key={piece}>{piece} <b>{n}</b></span>)}</div>
  </>
}
