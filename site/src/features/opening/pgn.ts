import { Chess, DEFAULT_POSITION, type Move } from 'chess.js'

export const openings = [
  { name: 'Sicilian Defense', pgn: '1. e4 c5 2. Nf3 d6' },
  { name: 'Italian Game', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4' },
  { name: 'Ruy Lopez', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5' },
  { name: 'Queen’s Gambit', pgn: '1. d4 d5 2. c4' },
  { name: 'Caro-Kann Defense', pgn: '1. e4 c6' },
  { name: 'French Defense', pgn: '1. e4 e6' },
  { name: 'Najdorf Variation', pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6' },
]

export interface Line {
  moves: Move[]
  error?: string
}

export function parseLine(pgn: string): Line {
  if (!pgn.trim()) return { moves: [] }
  if (pgn.length > 16000) return { moves: [], error: 'Paste just the opening of one game.' }

  const game = new Chess()
  try {
    game.loadPgn(pgn.trim())
    const moves = game.history({ verbose: true })
    const variant = game.getHeaders().Variant?.toLowerCase()
    if ((variant && variant !== 'standard') || (moves.length && moves[0].before !== DEFAULT_POSITION)) {
      return { moves: [], error: 'Use standard chess moves from the starting position.' }
    }
    if (!moves.length) return { moves, error: 'Enter at least one move.' }
    if (moves.some(move => move.san === '--')) return { moves: [], error: 'Remove null moves from the line.' }
    return { moves }
  } catch (err) {
    const invalid = err instanceof Error && err.message.match(/^Invalid move in PGN: (\S{1,12})$/)
    return { moves: [], error: invalid ? `Check the move “${invalid[1]}”.` : 'Check your PGN and paste one line from the first move.' }
  }
}
