import { useMemo, useState } from 'preact/hooks'
import { ArrowUpRight, ChevronDown } from 'lucide-preact'
import { label, gameURL } from './game'
import { fmt, nameOf, Readings, type Report } from './shared'
import { mean, pct, rate } from './style'
import { turns, type Summary } from './summary'
import { timeStats } from './trends'

function Chart({ game }: { game: Summary }) {
  const moves = useMemo(() => turns(game), [game])
  const [i, setIndex] = useState(0)
  const m = moves[i]
  const x = (index: number) => 30 + 540 * index / Math.max(1, moves.length - 1)
  const max = Math.max(1, game.initial ?? 0, ...moves.map(m => m.remaining ?? 0))
  const path = (values: (number | undefined)[]) => values.map((v, j) =>
    v == null ? '' : `${values[j - 1] == null ? 'M' : 'L'}${x(j)} ${20 + 176 * (1 - v)}`).join(' ')
  const clock = path(moves.map(m => m.remaining == null ? undefined : m.remaining / max))
  const score = path(moves.map(m => m.cp == null ? undefined : (Math.min(500, Math.max(-500, m.cp)) + 500) / 1000))
  return <>
    <div class="ins-plot">
      <div class="ins-tools">
        <b>{label(m)}</b>
        <span>Clock {fmt(m.remaining, 's')}</span>
        <span>Evaluation {m.cp != null && Math.abs(m.cp) === 10000 ? (m.cp > 0 ? '+M' : '−M') : fmt(m.cp == null ? undefined : m.cp / 100, '', 2)}</span>
      </div>
      <svg viewBox="0 0 600 213" aria-hidden="true" onPointerMove={e => {
        const rect = e.currentTarget.getBoundingClientRect()
        const ratio = ((e.clientX - rect.left) / rect.width * 600 - 30) / 540
        setIndex(Math.max(0, Math.min(moves.length - 1, Math.round(ratio * (moves.length - 1)))))
      }}>
        {[20, 64, 108, 152, 196].map(y => <line key={y} x1="30" x2="570" y1={y} y2={y} stroke="var(--line)" />)}
        <text x="0" y="24">{Math.round(max)}s</text><text x="0" y="200">0s</text>
        <text x="579" y="24">+5</text><text x="579" y="112">0</text><text x="579" y="200">−5</text>
        <path d={clock} stroke="var(--accent)" /><path d={score} stroke="var(--warm)" />
        <line x1={x(i)} x2={x(i)} y1="20" y2="196" stroke="var(--muted)" stroke-dasharray="3 4" />
      </svg>
      <input type="range" min="0" max={moves.length - 1} value={i} aria-label="Inspect turn" aria-valuetext={label(m)} onInput={e => setIndex(+e.currentTarget.value)} />
      <div class="bar"><small>{fmt(m.spent, 's')} spent · {m.phase}</small>
        <a href={gameURL(game, m.ply)} target="_blank" rel="noreferrer">Open move <ArrowUpRight /></a></div>
    </div>
    <small>After each of your moves. Scores are from your side, clipped at ±5 for the plot.
      {!score && ' This game has no evaluations.'}{!clock && ' This game has no clock history.'}</small>
  </>
}

export function Clock({ games }: Report) {
  const available = useMemo(() => games.filter(g => g.timeline), [games])
  const [id, setID] = useState('')
  const selected = available.find(g => g.id === id) ?? available.find(g => g.analyzed && g.timed) ?? available[0]
  const pageSize = 100
  const page = Math.floor(available.indexOf(selected) / pageSize)
  const pages = Math.ceil(available.length / pageSize)
  const { blunders, opening, ends, long, snap } = useMemo(() => timeStats(games), [games])
  const share = mean(opening)
  return <>
    <h2>Time management</h2>
    <p>Thinking time accounts for the increment and excludes your first turn.</p>
    <Readings rows={[
      ['Blunders with time left', rate(pct(blunders.filter(b => b > .5).length, blunders.length)), `Over half your clock · ${blunders.length} timed blunders`],
      ['Opening time', fmt(share == null ? undefined : share * 100, '%'), `Mean share of time spent · ${opening.length} games`],
      ['Entering the endgame', fmt(mean(ends), 's'), `Average remaining · ${ends.length} endings`],
      ['Instant reply after a long think', rate(pct(snap, long)), `≤1s after ≥40s · ${snap} of ${long} sequences`],
    ]} />
    {selected ? <>
      <div class="ins-heading"><h3>Clock and evaluation</h3>
        {pages > 1 && <label class="ins-select"><select aria-label="Timeline page" value={page}
          onChange={e => setID(available[+e.currentTarget.value * pageSize].id)}>
          {Array.from({ length: pages }, (_, i) =>
            <option key={i} value={i}>{i * pageSize + 1}–{Math.min(available.length, (i + 1) * pageSize)} of {available.length}</option>)}
        </select><ChevronDown /></label>}
        <label class="ins-select"><select aria-label="Game timeline" value={selected.id} onChange={e => setID(e.currentTarget.value)}>
          {available.slice(page * pageSize, (page + 1) * pageSize).map(g => <option key={g.id} value={g.id}>{nameOf(g)}</option>)}
        </select><ChevronDown /></label>
      </div>
      <Chart key={selected.id} game={selected} />
    </> : <p>No clocks or evaluations in this sample.</p>}
  </>
}
