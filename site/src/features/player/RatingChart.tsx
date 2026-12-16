import { useMemo, useState } from 'preact/hooks'
import { TrendingDown, TrendingUp } from 'lucide-preact'
import { ratingPlot, type RatingPoint } from './ratings'

const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

function DateAxis({ points }: { points: RatingPoint[] }) {
  const last = points.length - 1
  const count = Math.min(5, last + 1)
  const sameSeason = points[last].date - points[0].date < 180 * 86400000
  if (!last) return <div class="chart-dates single">{fullDate.format(points[0].date)}</div>
  return <div class="chart-dates">
    {Array.from({ length: count }, (_, i) => {
      const index = Math.round(i * last / (count - 1))
      const { date } = points[index]
      return <span key={date} style={{ left: `${index / last * 100}%` }}>
        {sameSeason ? day.format(date) : month.format(date).replace(' ', ' ’')}
      </span>
    })}
  </div>
}

interface ChartProps {
  points: RatingPoint[]
  name: string
  captured?: string
}

function RatingPlot({ points, name, plot }: ChartProps & { plot: ReturnType<typeof ratingPlot> }) {
  const [hover, setHover] = useState<number>()
  const { coordinates, path, ticks } = plot
  const last = points.length - 1
  const index = hover ?? last
  const point = points[index]
  const { x, y } = coordinates[index]
  const date = fullDate.format(point.date)

  function inspect(clientX: number, element: HTMLElement) {
    const { left, width } = element.getBoundingClientRect()
    setHover(Math.round(Math.min(1, Math.max(0, (clientX - left) / width)) * last))
  }

  return <div class="rating-plot" role="slider" tabIndex={0} aria-label={`${name} rating by rated day`}
    aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={index + 1} aria-valuetext={`${date}, rating ${point.rating}`}
    onPointerMove={e => inspect(e.clientX, e.currentTarget)}
    onPointerDown={e => inspect(e.clientX, e.currentTarget)}
    onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(undefined) }}
    onFocus={() => setHover(i => i ?? last)} onBlur={() => setHover(undefined)}
    onKeyDown={e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setHover(Math.max(0, index - 1))
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setHover(Math.min(last, index + 1))
      else if (e.key === 'Home') setHover(0)
      else if (e.key === 'End') setHover(last)
      else if (e.key === 'Escape') setHover(undefined)
      else return
      e.preventDefault()
    }}>
    {ticks.map((tick, i) => <div key={tick} class="chart-line" style={{ top: `${i * 25}%` }}><span>{tick}</span></div>)}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="rating-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="currentColor" stop-opacity=".29" />
          <stop offset="1" stop-color="currentColor" stop-opacity=".015" />
        </linearGradient>
      </defs>
      {last > 0 && <path d={`${path} L100,100 H0 Z`} fill="url(#rating-fill)" />}
      <path d={path} stroke="currentColor" stroke-width="2.15" vector-effect="non-scaling-stroke"
        stroke-linecap="round" stroke-linejoin="round" fill="none" />
    </svg>
    {hover !== undefined && <>
      <div class="chart-cursor" style={{ left: `${x}%` }} />
      <div class="rating-tip" style={{ left: `clamp(55px, ${x}%, 100% - 55px)`, top: `${y}%` }}
        data-below={y < 50}>
        <span>{date}</span><strong>{point.rating}</strong>
      </div>
    </>}
    <i class="chart-dot" style={{ left: `${x}%`, top: `${y}%` }} />
    <DateAxis points={points} />
  </div>
}

export function RatingChart({ points, name, captured }: ChartProps) {
  const [limit, setLimit] = useState(0)
  const shown = useMemo(() => limit ? points.slice(-limit) : points, [points, limit])
  const plot = useMemo(() => ratingPlot(shown), [shown])
  const { change, peak } = plot
  const Trend = change >= 0 ? TrendingUp : TrendingDown

  return <section class="panel history-panel" aria-label="Rating history">
    <div class="bar">
      <h2>Rating history</h2>
      {points.length > 30 && <div class="chart-period" role="group" aria-label="Rated days">
        {[30, 90, 0].filter(n => n < points.length).map(n =>
          <button key={n} type="button" aria-pressed={n === limit} onClick={() => setLimit(n)}>
            {n ? `Last ${n}` : 'All'}
          </button>)}
      </div>}
    </div>
    <div class="chart-summary">
      <strong>{name}</strong>
      {shown.length > 1 && <span class={change < 0 ? 'fall' : 'gain'}><Trend />{change > 0 ? '+' : ''}{change}</span>}
      <span>Peak {peak}</span>
      <span>{shown.length} rated {shown.length === 1 ? 'day' : 'days'}</span>
      {captured && <small>Snapshot · {captured}</small>}
    </div>
    <RatingPlot key={limit} points={shown} name={name} plot={plot} />
  </section>
}
