import type { Player } from './api'
import { number } from './history'

export function Results({ count }: { count: Player['count'] }) {
  const { win, draw, loss } = count ?? { win: 0, draw: 0, loss: 0 }
  const total = win + draw + loss
  const rows = [
    { label: 'Wins', color: 'var(--win)', value: win, offset: 0 },
    { label: 'Draws', color: 'var(--draw)', value: draw, offset: win },
    { label: 'Losses', color: 'var(--loss)', value: loss, offset: win + draw },
  ]
  const percent = (n: number) => (100 * n / total).toFixed(1) + '%'

  return <section class="panel results-panel" aria-label="Game results">
    <div class="bar"><h2>Game results</h2><span>All time</span></div>
    {total ? <>
      <div class="win-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {rows.map(({ value, offset, color }) => {
            const share = 100 * value / total
            const gap = value === total ? 0 : Math.min(0.75, share * 0.15)
            return value > 0 && <circle key={color} cx="60" cy="60" r="52" fill="none" stroke={color}
              stroke-width="12" pathLength="100" stroke-dasharray={`${share - gap} 100`}
              stroke-dashoffset={-100 * offset / total - gap / 2} transform="rotate(-90 60 60)" />
          })}
        </svg>
        <div><strong>{percent(win)}</strong><span>Win rate</span></div>
      </div>
      <dl>{rows.map(({ label, value, color }) =>
        <div key={label}>
          <dt><i style={{ background: color }} />{label}</dt>
          <dd>{number(value)}</dd>
          <dd>{percent(value)}</dd>
        </div>)}</dl>
    </> : <p>{count ? 'No completed games yet.' : 'Game totals unavailable.'}</p>}
  </section>
}
