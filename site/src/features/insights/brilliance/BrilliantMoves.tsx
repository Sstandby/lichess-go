import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Chess } from 'chess.js'
import { ArrowUpRight, ChevronLeft, ChevronRight, Cpu, Gem, LoaderCircle, Square } from 'lucide-preact'
import { Board } from '../../../board/Board'
import { gameURL, label, pieces } from '../game'
import { day, type Report } from '../shared'
import { analyzeSacrifices, depth } from '../engine'
import { blunderDrop, groupSacrifices, keyOf, reviewSacrifice, scoreLabel, talGoal, type Review, type Sacrifice } from './analysis'
import './brilliance.css'

const filters = [
  ['all', 'All'], ['brilliant', 'Brilliant'], ['advantage', 'Advantage'], ['blunder', 'Blunders'],
] as const
type Filter = typeof filters[number][0]

function Replay({ move, review, busy, scanning, check }: {
  move: Sacrifice, review?: Review, busy: boolean, scanning: boolean, check: () => void
}) {
  const [variation, setVariation] = useState(0)
  const [step, setStep] = useState(1)
  const brilliant = review?.verdict === 'Brilliant'
  const blunder = review?.outcome === 'blunder'
  const advantage = review?.outcome === 'advantage'
  const mark = brilliant ? '!!' : blunder ? '??' : undefined
  const lines = useMemo(() => {
    const line = (title: string, tokens: string[], score: string, start = 1) => {
      const board = new Chess(move.fen)
      return { title, moves: tokens.map(token => board.move(token)), score, start }
    }
    const lines = [line('Played', move.line, review ? scoreLabel(review.played) : '')]
    if (!review) return lines
    review.lines.forEach((choice, i) => lines.push(line(i ? 'Next best' : 'Best', choice.moves, scoreLabel(choice))))
    if (review.played.moves.length > 1 && !review.lines.includes(review.played))
      lines.push(line('Defense', review.played.moves, scoreLabel(review.played), 2))
    return lines
  }, [move, review])
  const current = lines[variation]
  return <div class="ins-split brilliant-replay" data-outcome={review?.outcome}>
    <Board key={keyOf(move)} title={`${move.color === 'white' ? 'White' : 'Black'} vs ${move.opponent}`}
      orientation={move.color} moves={current.moves} start={move.fen} playback={{ step, goTo: setStep }}
      annotation={step === 1 && current.moves[0].lan === move.uci ? mark : undefined} />
    <div>
      <div class="brilliant-meta">{day(move.date)} · {move.result}</div>
      <h3>{label(move)}{mark && <em>{mark}</em>}</h3>
      <strong class={blunder ? 'negative' : brilliant || advantage ? 'positive' : ''}>
        {blunder ? 'Blunder' : review?.verdict ?? (busy ? 'Analyzing position…' : 'Sacrifice candidate')}
        {advantage && ' · Advantage'}
      </strong>
      <p>Your opponent took the {pieces[move.piece].toLowerCase()} with {move.line[1]}. You gave up {move.cost} points of material
        {move.line[2] ? ` after ${move.line[2]}` : ''}.
        {blunder && ` This cost you an estimated ${review.drop.toFixed(1)} percentage points in winning chances.`}</p>
      {review ? <>
        <div class="brilliant-lines" role="group" aria-label="Replay line">
          {lines.map(({ title, moves, score, start }, i) =>
            <button key={title} aria-pressed={variation === i} onClick={() => { setVariation(i); setStep(start) }}>
              <span>{title}</span><b>{moves[start - 1].san}</b><span>{score}</span>
            </button>)}
        </div>
        <small>Stockfish 19 Lite · depth {depth} · scores for {move.color === 'white' ? 'White' : 'Black'}</small>
      </> : <button class="secondary" disabled={scanning} onClick={check}>
        {busy ? <LoaderCircle class="spin" /> : <Cpu />}Check move
      </button>}
      <div class="brilliant-notation" role="group" aria-label="Move sequence">
        {current.moves.map((m, i) => <button key={i} aria-pressed={step === i + 1} onClick={() => setStep(i + 1)}>
          {m.color === 'w' || i === 0 ? label({ san: m.san, ply: move.ply + i }) : m.san}
        </button>)}
      </div>
      <a href={gameURL(move, move.ply)} target="_blank" rel="noreferrer">Open game <ArrowUpRight /></a>
    </div>
  </div>
}

export function BrilliantMoves({ games, reviews, show }: Report) {
  const candidates = useMemo(() => games.flatMap(g => g.sacrifices).sort((a, b) =>
    Number(b.promising) - Number(a.promising) || Number(b.san.endsWith('+')) - Number(a.san.endsWith('+'))), [games])
  const [selected, setSelected] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(0)
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const preview = useRef<HTMLDivElement>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const groups = groupSacrifices(candidates, reviews)
  const earned = new Set(groups.brilliant.map(m => m.id)).size >= talGoal(games.length)
  const { remaining } = groups
  const list = groups[filter]
  const current = list.find(m => keyOf(m) === selected) ?? list[0]
  const pageSize = 6
  const checked = candidates.length - remaining.length

  async function scan(queue: Sacrifice[]) {
    if (controller.current || !queue.length) return
    const task = new AbortController()
    controller.current = task
    setError('')
    setActive(keyOf(queue[0]))
    let i = 0
    try {
      for await (const analysis of analyzeSacrifices(queue, task.signal)) {
        if (task.signal.aborted) return
        const move = queue[i++]
        reviews.set(keyOf(move), reviewSacrifice(analysis))
        setActive(queue[i] ? keyOf(queue[i]) : '')
      }
    } catch (error) {
      if (!task.signal.aborted) setError((error as Error).message)
    } finally {
      controller.current = null
      setActive('')
    }
  }

  function browse(filter: Filter, page: number) {
    setFilter(filter)
    setPage(page)
    setSelected(keyOf(groups[filter][page * pageSize]))
  }

  return <>
    <div class="brilliant-header">
      <h2>Brilliant moves</h2>
      {!!active ? <button class="secondary" onClick={() => controller.current?.abort()}><Square />Stop scan</button>
        : !!remaining.length && <button class="secondary" onClick={() => void scan(remaining)}>
          <Cpu />{checked ? 'Scan remaining' : 'Scan all'} ({remaining.length})</button>}
    </div>
    <p>Find sacrifices that stand up to Stockfish’s best defense. Analysis runs on this device.</p>
    <button class="brilliant-link" onClick={() => show('personality')}>
      <Gem />{earned ? 'Sons of Tal earned · ' : ''}View chess personality <ArrowUpRight />
    </button>
    {error && <p role="alert">{error}</p>}
    {!current ? <p class="ins-callout">No qualifying sacrifices in {games.length} games. Try a larger archive or another time control.</p>
      : <>
        <div class="brilliant-summary">
          <div class="ins-controls" role="group" aria-label="Filter sacrifices">
            {filters.map(([id, name]) => <button key={id} aria-pressed={filter === id} disabled={!groups[id].length}
              onClick={() => browse(id, 0)}>{name} <span>{groups[id].length}</span></button>)}
          </div>
          <small role="status">{checked} / {candidates.length} checked</small>
        </div>
        <progress aria-label="Checked sacrifices" max={candidates.length} value={checked} />
        <div ref={preview} class="brilliant-preview">
          <Replay key={keyOf(current)} move={current} review={reviews.get(keyOf(current))}
            busy={active === keyOf(current)} scanning={!!active} check={() => void scan([current])} />
        </div>
        <div class="ins-heading">
          <h3>{filter === 'all' ? 'Sacrifices' : filter === 'advantage' ? 'Sacrifices with an advantage'
            : filter === 'blunder' ? 'Blunders' : 'Brilliant sacrifices'}</h3>
          {list.length > pageSize && <div class="bar">
            <button class="icon" disabled={!page} aria-label="Previous sacrifices" onClick={() => browse(filter, page - 1)}><ChevronLeft /></button>
            <small>{page + 1} / {Math.ceil(list.length / pageSize)}</small>
            <button class="icon" disabled={(page + 1) * pageSize >= list.length} aria-label="Next sacrifices"
              onClick={() => browse(filter, page + 1)}><ChevronRight /></button>
          </div>}
        </div>
        <div class="brilliant-list">
          {list.slice(page * pageSize, (page + 1) * pageSize).map(m => {
            const key = keyOf(m)
            const review = reviews.get(key)
            return <button key={key} aria-pressed={current === m} onClick={() => {
              setSelected(key)
              preview.current?.scrollIntoView({ block: 'start' })
            }}>
              <img src={`./pieces/gioco/w${m.piece.toUpperCase()}.svg`} alt="" />
              <b>{label(m)}</b>
              <span>{m.opponent}<small>{day(m.date)} · {m.result}</small></span>
              {active === key ? <LoaderCircle class="spin" /> : review?.verdict === 'Brilliant' ? <em>!! Brilliant</em>
                : review?.outcome === 'blunder' ? <em class="negative">?? Blunder</em>
                : review?.outcome === 'advantage' ? <small class="positive">Advantage</small>
                : <small>{review ? 'Checked' : 'Unchecked'}</small>}
            </button>
          })}
        </div>
      </>}
    <details class="ins-note" open={!candidates.length}>
      <summary>How we score sacrifices</summary>
      <p>We look for a piece taken on its destination on the next turn, with at least two points of material
        still given up after your next move. Declined offers and ordinary trades are outside this search.</p>
      <p><b>Brilliant (!!)</b> · Stockfish must rank the move first at depth {depth}, score it at least −0.50 and prefer it by at least 0.80.
        A forced mate beats a numerical score. We exclude forced moves and positions where the alternative
        also forces mate or scores +3.00 or better.</p>
      <p><b>Blunder (??)</b> · Your move lost at least {blunderDrop} percentage points in estimated winning chances
        compared with the best move. We use the <a href="https://lichess.org/page/accuracy" target="_blank" rel="noreferrer">Lichess Win% formula</a>.</p>
      <p><b>Advantage</b> · Your move left you at +1.00 or better or with a forced mate, without a blunder.
        A brilliant can also leave an advantage. Played shows the actual game, with the score against best defense.</p>
      <p>This is a lichess-go classification. Archived evaluations help order candidates. Only a local engine
        check earns the mark. Leaving this report pauses the scan. Results last until you start another archive or reload.</p>
    </details>
  </>
}
