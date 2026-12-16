import { useMemo, useState } from 'preact/hooks'
import { Atom, ChessKnight, Crown, Dices, Flame, Mail, Rabbit, Rocket, Turtle, Zap } from 'lucide-preact'
import type { Player, RatingHistory } from './api'
import { number } from './history'
import { ratingSeries, ratingPlot, type RatingPoint } from './ratings'
import { RatingChart } from './RatingChart'
import { Results } from './Results'
import './performance.css'

const ratings = [
  { key: 'bullet', name: 'Bullet', Icon: Rocket },
  { key: 'blitz', name: 'Blitz', Icon: Zap },
  { key: 'rapid', name: 'Rapid', Icon: Rabbit },
  { key: 'classical', name: 'Classical', Icon: Turtle },
  { key: 'correspondence', name: 'Correspondence', Icon: Mail },
  { key: 'ultraBullet', name: 'UltraBullet', Icon: Flame },
  { key: 'chess960', name: 'Chess960', Icon: Dices },
  { key: 'atomic', name: 'Atomic', Icon: Atom },
  { key: 'crazyhouse', name: 'Crazyhouse', Icon: ChessKnight },
  { key: 'kingOfTheHill', name: 'King of the Hill', Icon: Crown },
  { key: 'racingKings', name: 'Racing Kings', Icon: Crown },
  { key: 'horde', name: 'Horde', Icon: ChessKnight },
  { key: 'threeCheck', name: 'Three-check', Icon: Crown },
  { key: 'antichess', name: 'Antichess', Icon: ChessKnight },
]

export function activeRatings(player: Player) {
  return ratings.flatMap(mode => {
    const perf = player.perfs?.[mode.key]
    return perf?.games ? [{ ...mode, ...perf }] : []
  }).sort((a, b) => b.games - a.games)
}

function Sparkline({ points }: { points: RatingPoint[] }) {
  const path = useMemo(() => ratingPlot(points).path, [points])
  return <svg class="spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={path} vector-effect="non-scaling-stroke" fill="none" stroke="currentColor" stroke-linejoin="round" />
  </svg>
}

function GameCounts({ modes, selected, error }: { modes: ReturnType<typeof activeRatings>, selected: string, error?: string }) {
  const visible = modes.slice(0, 5)
  const chosen = modes.find(mode => mode.key === selected)
  if (chosen && !visible.includes(chosen)) visible[4] = chosen
  return <section class="panel game-counts">
    <h2>Games by format</h2>
    <p>{error || 'No public rating history for this format.'}</p>
    {visible.map(({ key, name, games }) =>
      <div key={key} data-selected={key === selected}><span>{name}</span><div><i style={{ width: `${games / modes[0].games * 100}%` }} /></div>{number(games)}</div>)}
  </section>
}

interface PerformanceProps {
  player: Player
  history?: RatingHistory[]
  historyError?: string
  captured?: string
}

export function Performance({ player, history, historyError, captured }: PerformanceProps) {
  const modes = useMemo(() => activeRatings(player), [player])
  const series = useMemo(() => ratingSeries(history ?? []), [history])
  const [selected, setSelected] = useState('')
  const current = modes.find(mode => mode.key === selected) ?? modes[0]
  const points = current && series.get(current.key)
  return <section class="performance" aria-label="Player overview">
    {current && <div class="formats" role="group" aria-label="Rating by format">
      {modes.map(({ key, name, Icon, rating, games, prov }) => {
        const trend = series.get(key)
        return <button key={key} type="button" aria-pressed={current.key === key} onClick={e => {
          setSelected(key)
          e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }}>
          <span><Icon />{name}</span>
          <strong><span>{rating}</span>{prov && <sup title="Provisional rating">?</sup>}</strong>
          <small>{number(games)} {games === 1 ? 'game' : 'games'}</small>
          {trend && trend.length > 1 && <Sparkline points={trend} />}
        </button>
      })}
    </div>}
    <div class="charts">
      {!current ? <div class="panel no-ratings">No games with a performance rating yet.</div>
        : !history ? <div class="panel pending-chart" aria-label="Loading rating history" aria-busy="true" />
        : points?.length ? <RatingChart key={current.key} name={current.name} points={points} captured={captured} />
        : <GameCounts modes={modes} selected={current.key} error={historyError} />}
      <Results count={player.count} />
    </div>
  </section>
}
