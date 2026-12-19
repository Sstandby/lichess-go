import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, Cpu } from 'lucide-preact'
import { Board } from '../../board/Board'
import { Explorer } from './Explorer'
import { bestMove } from './engine'
import { gameURL } from './game'
import { day } from './shared'
import { type Position, asSAN } from './training'

interface ExerciseProps {
  puzzle: Position
  speed: string
  onAttempt?: (move: string) => void
  onGrade?: (best: string, matched: boolean) => void
}

export function Exercise({ puzzle: p, speed, onAttempt, onGrade }: ExerciseProps) {
  const [from, setFrom] = useState<Square>()
  const [promotions, setPromotions] = useState<Move[]>([])
  const [answer, setAnswer] = useState<Move>()
  const [engine, setEngine] = useState(p.best ? asSAN(p.fen, p.best) : undefined)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const chess = new Chess(p.fen)
  const choices = from ? chess.moves({ square: from, verbose: true }) : []

  function play(move: Move) {
    setAnswer(move)
    setPromotions([])
    onAttempt?.(move.san)
    if (engine) onGrade?.(engine, move.san === engine)
  }
  function choose(square: Square) {
    const options = choices.filter(m => m.to === square)
    if (options.length === 1) return play(options[0])
    setPromotions(options)
    if (!options.length) setFrom(chess.get(square)?.color === chess.turn() && from !== square ? square : undefined)
  }
  async function evaluate() {
    const c = new AbortController()
    controller.current = c
    setLoading(true)
    setError('')
    try {
      const san = asSAN(p.fen, await bestMove(p.fen, c.signal))
      if (!san) throw new Error()
      if (c.signal.aborted) return
      setEngine(san)
      onGrade?.(san, answer?.san === san)
    } catch {
      if (!c.signal.aborted) setError('Stockfish could not evaluate this position. Try again.')
    } finally {
      if (!c.signal.aborted) setLoading(false)
    }
  }

  return <div class="ins-split">
    <Board key={answer?.san ?? "start"} title={`${chess.turn() === 'w' ? 'White' : 'Black'} to move · ${chess.moveNumber()}`}
      moves={answer ? [answer] : []} start={p.fen}
      interaction={answer ? undefined : { selected: from, targets: choices.map(m => m.to), choose }} />
    <div class="ins-response">
      <small>{day(p.date)} · vs {p.opponent}</small>
      {!answer ? <>
        <h3>What would you play?</h3>
        <p>Select a piece and its destination. Make your choice before revealing the original move.</p>
        {promotions.length > 0 && <div class="ins-tools">{promotions.map(m =>
          <button key={m.san} class="secondary" onClick={() => play(m)}>{m.san}</button>)}</div>}
      </> : <>
        <h3>{answer.san === p.move ? 'Same move as before' : 'A different choice'}</h3>
        <dl>
          <div><dt>Your move now</dt><dd>{answer.san}</dd></div>
          <div><dt>Original move</dt><dd>{p.move}</dd></div>
          <div><dt>{p.best ? 'Stockfish · archive' : 'Stockfish Lite · depth 14'}</dt><dd>{engine ?? '—'}</dd></div>
        </dl>
        {!engine && <button class="secondary" disabled={loading} onClick={() => void evaluate()}>
          <Cpu />{loading ? 'Evaluating…' : 'Ask Stockfish'}</button>}
        {error && <p role="alert">{error}</p>}
        {engine && <p>{answer.san === engine ? 'Your move matches the engine.' : 'The engine prefers ' + engine + '. Other moves may also work.'}</p>}
        <p>Original line</p><code>{p.line.join(' ')}</code>
        <a href={gameURL(p, p.ply - 1)} target="_blank" rel="noreferrer">Replay the game <ArrowUpRight /></a>
        <Explorer fen={p.fen} rating={p.rating} speed={speed} />
      </>}
    </div>
  </div>
}
