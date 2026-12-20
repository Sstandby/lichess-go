import { Chess, DEFAULT_POSITION, type Move, type Square } from 'chess.js'
import { ArrowDownUp, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-preact'
import { useState } from 'preact/hooks'
import './board.css'

interface BoardProps {
  orientation?: 'black' | 'white'
  moves: Move[]
  title: string
  start?: string
  initialStep?: number
  playback?: { step: number, goTo: (step: number) => void }
  lastMove?: string
  annotation?: string
  interaction?: {
    selected?: Square
    targets: Square[]
    hint?: Square
    choose: (square: Square) => void
  }
}

const pieces = { p: 'pawn', b: 'bishop', k: 'king', n: 'knight', r: 'rook', q: 'queen' }

export function Board({ moves, title, start = DEFAULT_POSITION, initialStep = moves.length,
  lastMove, annotation, orientation, interaction, playback }: BoardProps) {
  const [localStep, setStep] = useState(initialStep)
  const step = playback?.step ?? localStep
  const goTo = playback?.goTo ?? setStep
  const [flipped, setFlipped] = useState(orientation ? orientation === 'black' : start.split(' ')[1] === 'b')
  const last = moves[step - 1]
  const fen = last?.after ?? start
  const position = new Chess(fen)
  const moveNumber = last?.before.split(' ')[5]
  const squares = position.board().flat()
  if (flipped) squares.reverse()

  const controls = [
    { Icon: ChevronFirst, name: 'First position', target: 0 },
    { Icon: ChevronLeft, name: 'Previous move', target: step - 1 },
    { Icon: ChevronRight, name: 'Next move', target: step + 1 },
    { Icon: ChevronLast, name: 'Last position', target: moves.length },
  ]

  return <section class="preview" aria-label="Position preview">
    <div class="bar board-title">
      <strong>{title}</strong>
      <button type="button" class="icon" aria-label="Flip board" title="Flip board"
        onClick={() => setFlipped(!flipped)}><ArrowDownUp /></button>
    </div>
    <div class="board" role={interaction ? 'group' : 'img'} aria-label={`${position.turn() === 'w' ? 'White' : 'Black'} to move. ${squares
      .filter(p => p !== null).map(p => `${p.color === 'w' ? 'White' : 'Black'} ${pieces[p.type]} ${p.square}`).join(', ')}`}>
      {squares.map((piece, index) => {
        const i = flipped ? 63 - index : index
        const file = 'abcdefgh'[i % 8]
        const rank = 8 - Math.floor(i / 8)
        const square = (file + rank) as Square
        const highlight = last ? square === last.to || square === last.from : lastMove?.includes(square)
        const dark = (rank + i % 8) % 2 === 1
        const classes = `square ${dark ? 'dark' : 'light'}${highlight ? ' last' : ''}`
        const content = <>
          {index % 8 === 0 && <span class="rank" aria-hidden="true">{rank}</span>}
          {index >= 56 && <span class="file" aria-hidden="true">{file}</span>}
          {annotation && last?.to === square && <span class="board-mark">{annotation}</span>}
          {piece && <img src={`./pieces/gioco/${piece.color}${piece.type.toUpperCase()}.svg`} draggable={false} alt="" />}
        </>
        if (!interaction) return <div class={classes} key={square}>{content}</div>
        const target = interaction.targets.includes(square)
        const name = piece ? `${piece.color === 'w' ? 'White' : 'Black'} ${pieces[piece.type]}` : 'empty'
        return <div key={square} class={classes} data-hint={interaction.hint === square}>
          {content}
          <button type="button" class="square-control" aria-label={`${square}, ${name}`}
            aria-pressed={interaction.selected === square} tabIndex={target || piece?.color === position.turn() ? 0 : -1}
            data-target={target} data-capture={target && !!piece} onClick={() => interaction.choose(square)} />
        </div>
      })}
    </div>
    <div class="bar playback">
      <span aria-live="polite">{last ? `${moveNumber}${last.color === 'w' ? '.' : '...'} ${last.san}` : 'Start'}</span>
      <div class="move-controls">
        {controls.map(({ Icon, name, target }) =>
          <button type="button" class="icon" key={name} aria-label={name} title={name}
            disabled={target < 0 || target > moves.length || target === step} onClick={() => goTo(target)}>
            <Icon />
          </button>)}
      </div>
      <a class="icon" href={`https://lichess.org/analysis/standard/${fen.replaceAll(' ', '_')}`}
        target="_blank" rel="noreferrer" title="Analyze on Lichess" aria-label="Analyze on Lichess"><ExternalLink /></a>
    </div>
  </section>
}
