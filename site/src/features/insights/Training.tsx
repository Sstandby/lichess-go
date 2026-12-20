import { useMemo, useState } from 'preact/hooks'
import { ArrowRight, RotateCcw } from 'lucide-preact'
import { Exercise } from './Exercise'
import { type Report, day } from './shared'
import { positionKey, prioritize, read, save, schedule, type Position, type Schedule } from './training'
import { rate, pct } from './style'

function storeKey(report: Report, type: string) {
  return ['insights', type, report.player.toLowerCase(), report.speed, report.group, report.demo ? 'sample' : 'live'].join('.')
}

export function BlindSpots(report: Report) {
  const key = storeKey(report, 'reviews')
  const [reviews, setReviews] = useState(() => read<Schedule>(key, {}))
  const [filter, setFilter] = useState('')
  const [active, setActive] = useState<Position>()
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(Date.now)
  const cards = useMemo(() => prioritize(report.games.flatMap(g => g.mistakes)), [report.games])
  const tags = [...new Set(cards.flatMap(p => p.themes))].map(name => ({
    name, n: cards.filter(p => p.themes.includes(name)).length,
  })).sort((a, b) => b.n - a.n)
  const relevant = (p: Position) => !filter || p.themes.includes(filter)
  const due = Object.values(reviews).filter(r => relevant(r.position) && r.due <= now)
    .sort((a, b) => a.due - b.due)
  const queue = [...due.map(r => r.position), ...cards.filter(p => !reviews[positionKey(p)] && relevant(p))]
  const puzzle = active ?? queue[0]
  const index = queue.findIndex(p => puzzle && positionKey(p) === positionKey(puzzle))
  const next = index < 0 ? queue[0] : queue.length > 1 ? queue[(index + 1) % queue.length] : undefined
  function select(theme: string) {
    setFilter(theme)
    setActive(undefined)
    setMessage('')
    setNow(Date.now())
  }
  function grade(best: string, matched: boolean) {
    const id = positionKey(puzzle)
    const record = schedule(reviews[id], { ...puzzle, best }, matched, Date.now())
    const updated = { ...reviews, [id]: record }
    setActive(puzzle)
    setReviews(updated)
    setMessage(save(key, updated) ? 'Next review · ' + (matched ? day(record.due) : 'in 10 minutes')
      : 'Browser storage unavailable. This review will last until you leave the report.')
  }
  return <>
    <h2>Blind spots</h2>
    <p>Replay the position before a mistake. Tags describe possible threats in the opponent’s reply. A position can have several tags.</p>
    <div class="ins-tools ins-themes">
      <button aria-pressed={!filter} onClick={() => select('')}>All {cards.length}</button>
      {tags.map(({ name, n }) => <button key={name} aria-pressed={filter === name} onClick={() => select(name)}>{name} {n}</button>)}
    </div>
    <div class="ins-heading"><h3>{due.length} due · {queue.length - due.length} new</h3>
      {puzzle && next && <button class="secondary" onClick={() => { setActive(next); setNow(Date.now()); setMessage('') }}>Next position <ArrowRight /></button>}
    </div>
    {puzzle ? <Exercise key={positionKey(puzzle)} puzzle={puzzle} speed={report.speed} onGrade={grade} />
      : <p>{cards.length ? 'No more reviews due for this selection.' : 'No evaluated mistakes to review in this sample.'}</p>}
    {message && <p class="ins-callout" role="status">{message}</p>}
    <details class="ins-note"><summary>Review schedule and data</summary>
      <p>We schedule a retry in ten minutes for a different move. Matching the top move advances the interval to 1, 3, 7, 14 and then 30 days.
        If there is no archived suggestion, ask Stockfish to grade the position. Review positions stay in this browser, grouped by player, time control and opponent filter.</p>
      <button class="secondary" onClick={() => select(filter)}><RotateCcw />Refresh queue</button>
    </details>
  </>
}

export function Predict(report: Report) {
  const key = storeKey(report, 'predictions')
  const [attempts, setAttempts] = useState(() => read<Record<string, boolean>>(key, {}))
  const [index, setIndex] = useState(0)
  const [saved, setSaved] = useState(true)
  const cards = useMemo(() => report.games.map(g => g.prediction).reverse(), [report.games])
  const card = cards[index]
  const recorded = cards.map(p => attempts[positionKey(p)]).filter(v => v != null)
  function record(move: string) {
    const updated = { ...attempts, [positionKey(card)]: move === card.move }
    setAttempts(updated)
    setSaved(save(key, updated))
  }
  return <>
    <h2>What would you play?</h2>
    <p>Start with the oldest game in your selection. Compare your choice with the original move before seeing how the game continued.</p>
    <div class="ins-heading"><h3>Position {index + 1} / {cards.length}</h3>
      {cards.length > 1 && <button class="secondary" onClick={() => setIndex((index + 1) % cards.length)}>Next game <ArrowRight /></button>}
    </div>
    <Exercise key={positionKey(card)} puzzle={card} speed={report.speed} onAttempt={record} />
    <p class="ins-callout" role="status">Different choices · <b>{rate(pct(recorded.filter(v => !v).length, recorded.length))}</b> across {recorded.length} positions.
      {saved ? ' The latest attempt per position is stored in this browser.' : ' Browser storage unavailable.'}</p>
  </>
}
