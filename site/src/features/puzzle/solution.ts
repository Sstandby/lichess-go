import { Chess } from 'chess.js'
import type { Puzzle } from './api'

export function puzzleLine({ game, puzzle }: Puzzle) {
  if (!puzzle.solution?.length) throw new Error('This puzzle has no solution available.')
  const board = new Chess()
  if (puzzle.fen) {
    const fields = puzzle.fen.split(' ')
    // Lichess may reset the FEN move counter even in a late endgame.
    if (puzzle.initialPly != null && fields.length === 6) {
      fields[5] = String(Math.floor((puzzle.initialPly + 1) / 2) + 1)
    }
    board.load(fields.join(' '))
  } else board.loadPgn(game.pgn)
  const start = board.fen()
  const moves = puzzle.solution.map(uci => board.move(uci))
  return { start, moves, puzzle, game }
}

export type Exercise = ReturnType<typeof puzzleLine>
