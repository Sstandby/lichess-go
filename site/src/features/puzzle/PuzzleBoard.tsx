import { Chess, type Move, type Square } from 'chess.js'
import { CheckCircle2, Eye, Lightbulb, RotateCcw } from 'lucide-preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { Board } from '../../board/Board'
import type { Exercise } from './solution'

const promotions = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }

export function PuzzleBoard({ exercise, daily }: { exercise: Exercise, daily: boolean }) {
  const { puzzle, start } = exercise
  const [step, setStep] = useState(0)
  const [review, setReview] = useState(false)
  const [selected, setSelected] = useState<Square>()
  const [promotion, setPromotion] = useState<Square>()
  const [hint, setHint] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [alternative, setAlternative] = useState<Move>()
  const moves = alternative ? [...exercise.moves.slice(0, -1), alternative] : exercise.moves
  const next = moves[step]
  const solved = !next && !review
  const replying = !review && !!next && step % 2 === 1
  const position = useMemo(() => new Chess(next?.before ?? start), [next, start])
  const legal = selected ? position.moves({ square: selected, verbose: true }) : []
  const side = start.split(' ')[1] === 'w' ? 'White' : 'Black'

  useEffect(() => {
    if (!replying) return
    const timer = setTimeout(() => setStep(s => s + 1), 360)
    return () => clearTimeout(timer)
  }, [replying])

  function goTo(target: number) {
    setSelected(undefined)
    setPromotion(undefined)
    setFeedback('')
    setHint(false)
    setReview(target > 0)
    setStep(target)
    if (!target) setAlternative(undefined)
  }

  function choose(square: Square, piece?: string) {
    setPromotion(undefined)
    setFeedback('')
    if (position.get(square)?.color === position.turn()) {
      setSelected(square === selected ? undefined : square)
      return
    }
    const move = legal.find(m => m.to === square && (!piece || m.promotion === piece))
    if (!move) {
      setFeedback(selected ? 'Choose a marked square.' : `Select a ${side.toLowerCase()} piece.`)
      return
    }
    if (move.promotion && !piece) {
      setPromotion(square)
      return
    }
    setSelected(undefined)
    if (move.lan !== next.lan) {
      if (step !== moves.length - 1 || !move.san.endsWith('#')) {
        setFeedback(`${move.san} isn’t the solution. Try again.`)
        return
      }
      setAlternative(move)
    }
    setHint(false)
    setStep(step + 1)
  }

  const message = review ? 'Reviewing the solution' : solved ? 'Puzzle solved!' :
    replying ? 'Correct! Opponent to move…' : feedback ||
      (hint ? `Move the piece on ${next.from}.` : step ? 'Correct! Keep going.' : 'Select a piece and its destination.')

  return <section class="puzzle-board">
    <Board moves={moves} start={start} lastMove={puzzle.lastMove}
      title={`${daily ? 'Today’s puzzle' : 'Recommended puzzle'}  #${puzzle.id}`}
      playback={{ step, goTo }}
      interaction={!review && !solved && !replying ? {
        selected, targets: legal.map(m => m.to), hint: hint ? next.from : undefined, choose,
      } : undefined} />
    <div class="training-actions">
      <span role="status" class={solved ? 'solved' : ''}>
        {solved && <CheckCircle2 />}{message}
      </span>
      {promotion ? <div class="promotion" role="group" aria-label="Promote to">
        {Object.entries(promotions).map(([piece, name]) =>
          <button key={piece} type="button" onClick={() => choose(promotion, piece)}>{name}</button>)}
      </div> : review || solved ?
        <button type="button" class="secondary" onClick={() => goTo(0)}><RotateCcw />Try again</button> :
        <div class="training-tools">
          <button type="button" disabled={replying || hint} onClick={() => {
            setHint(true)
            setSelected(next.from)
            setFeedback('')
          }}><Lightbulb />Hint</button>
          <button type="button" class="secondary" onClick={() => goTo(moves.length)}><Eye />Solution</button>
        </div>}
    </div>
    {(review || solved) && <div class="solution-line" aria-label="Solution moves">
      {moves.map((move, i) => <button key={i} type="button" aria-current={step === i + 1 ? 'step' : undefined}
        onClick={() => goTo(i + 1)}>{move.before.split(' ')[5]}{move.color === 'w' ? '.' : '...'} {move.san}</button>)}
    </div>}
  </section>
}
