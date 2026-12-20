import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Chess } from 'chess.js'
import { ArrowUpRight, ChevronLeft, ChevronRight, Cpu, Gem, LoaderCircle, Square } from 'lucide-preact'
import { Board } from '../../../board/Board'
import { gameURL, label, pieces } from '../game'
import { day, type Report } from '../shared'
import { analyzePositions, depth } from '../engine'
import { keyOf, scoreLabel, talGoal, verdict, type Review, type Sacrifice } from './analysis'
import './brilliance.css'

function Replay({ move, review, busy, scanning, check }: {
  move: Sacrifice, review?: Review, busy: boolean, scanning: boolean, check: () => void
}) {
  const [variation, setVariation] = useState(0)
  const [step, setStep] = useState(1)
  const brilliant = review?.verdict === 'Brilliant'
  const lines = useMemo(() => {
    const play = (tokens: string[]) => {
      const board = new Chess(move.fen)
      return tokens.map(token => board.move(token))
    }
    return [
      { title: 'Played', moves: play(move.line), score: '' },
      ...review?.lines.map((line, i) => ({
        title: i === 0 ? 'Best' : 'Next best', moves: play(line.moves), score: scoreLabel(line),
      })) ?? [],
    ]
  }, [move, review])
  const current = lines[variation]
  return <div class="ins-split brilliant-replay">
    <Board key={keyOf(move)} title={`${move.color === 'white' ? 'White' : 'Black'} vs ${move.opponent}`}
      orientation={move.color} moves={current.moves} start={move.fen} playback={{ step, goTo: setStep }}
      annotation={brilliant && step === 1 && variation !== 2 ? '!!' : undefined} />
    <div>
      <div class="brilliant-meta">{day(move.date)} · {move.result}</div>
      <h3>{label(move)}{brilliant && <em>!!</em>}</h3>
      <strong class={brilliant ? 'positive' : ''}>{review?.verdict ?? (busy ? 'Analyzing position…' : 'Sacrifice candidate')}</strong>
      <p>Your opponent took the {pieces[move.piece].toLowerCase()} with {move.line[1]}. You gave up {move.cost} points of material
        {move.line[2] ? ` after ${move.line[2]}` : ''}.</p>
      {review ? <>
        <div class="brilliant-lines" role="group" aria-label="Replay line">
          {lines.map(({ title, moves, score }, i) =>
            <button key={title} aria-pressed={variation === i} onClick={() => { setVariation(i); setStep(1) }}>
              <span>{title}</span><b>{moves[0].san}</b><span>{score || 'Game'}</span>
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
  const [onlyBrilliant, setOnlyBrilliant] = useState(false)
  const [page, setPage] = useState(0)
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const preview = useRef<HTMLDivElement>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const confirmed = candidates.filter(m => reviews.get(keyOf(m))?.verdict === 'Brilliant')
  const earned = new Set(confirmed.map(m => m.id)).size >= talGoal(games.length)
  const remaining = candidates.filter(m => !reviews.has(keyOf(m)))
  const list = onlyBrilliant ? confirmed : candidates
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
      for await (const lines of analyzePositions(queue.map(m => m.fen), task.signal)) {
        if (task.signal.aborted) return
        const move = queue[i++]
        reviews.set(keyOf(move), { lines, verdict: verdict(move.uci, lines) })
        setActive(queue[i] ? keyOf(queue[i]) : '')
      }
    } catch (error) {
      if (!task.signal.aborted) setError((error as Error).message)
    } finally {
      controller.current = null
      setActive('')
    }
  }

  function browse(brilliant: boolean, page: number) {
    setOnlyBrilliant(brilliant)
    setPage(page)
    setSelected(keyOf((brilliant ? confirmed : candidates)[page * pageSize]))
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
          <div class="ins-controls">
            <button aria-pressed={!onlyBrilliant} onClick={() => browse(false, 0)}>All <span>{candidates.length}</span></button>
            <button aria-pressed={onlyBrilliant} disabled={!confirmed.length} onClick={() => browse(true, 0)}>
              <Gem />Brilliant <span>{confirmed.length}</span>
            </button>
          </div>
          <small role="status">{checked} / {candidates.length} checked</small>
        </div>
        <progress aria-label="Checked sacrifices" max={candidates.length} value={checked} />
        <div ref={preview} class="brilliant-preview">
          <Replay key={keyOf(current)} move={current} review={reviews.get(keyOf(current))}
            busy={active === keyOf(current)} scanning={!!active} check={() => void scan([current])} />
        </div>
        <div class="ins-heading">
          <h3>{onlyBrilliant ? 'Brilliant sacrifices' : 'Sacrifices'}</h3>
          {list.length > pageSize && <div class="bar">
            <button class="icon" disabled={!page} aria-label="Previous sacrifices" onClick={() => browse(onlyBrilliant, page - 1)}><ChevronLeft /></button>
            <small>{page + 1} / {Math.ceil(list.length / pageSize)}</small>
            <button class="icon" disabled={(page + 1) * pageSize >= list.length} aria-label="Next sacrifices"
              onClick={() => browse(onlyBrilliant, page + 1)}><ChevronRight /></button>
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
                : <small>{review ? 'Checked' : 'Unchecked'}</small>}
            </button>
          })}
        </div>
      </>}
    <details class="ins-note" open={!candidates.length}>
      <summary>How a move earns !!</summary>
      <p>We look for a piece taken on its destination on the next turn, with at least two points of material
        still given up after your next move. Declined offers and ordinary trades are outside this search.</p>
      <p>Stockfish must rank the move first at depth {depth}, score it at least −0.50 and prefer it by at least 0.80.
        A forced mate beats a numerical score. We exclude forced moves and positions where the alternative
        also forces mate or scores +3.00 or better.</p>
      <p>This is a lichess-go classification. Archived evaluations help order candidates. Only a local engine
        check earns the mark. Leaving this report pauses the scan. Results last until you start another archive or reload.</p>
    </details>
  </>
}
