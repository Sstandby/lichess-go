import type { Game } from '../game.ts'
import type { Line } from '../engine.ts'

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const captured = (piece?: keyof typeof value) => piece ? value[piece] : 0

export function sacrifices(game: Game) {
  return game.us.flatMap(move => {
    const reply = game.moves[move.ply]
    if (!reply || reply.to !== move.to || reply.captured !== move.piece || reply.san.endsWith('#')) return []
    const next = game.moves[move.ply + 1]
    const promotion = next?.uci[4] as keyof typeof value | undefined
    const regained = captured(move.captured) + captured(next?.captured) + (promotion ? value[promotion] - 1 : 0)
    const cost = value[move.piece] - regained
    if (cost < 2) return []
    return [{
      id: game.id, color: game.color, opponent: game.opponent, date: game.start, result: game.result,
      ply: move.ply, san: move.san, uci: move.uci, piece: move.piece, cost, fen: move.fen,
      line: game.moves.slice(move.ply - 1, move.ply + 7).map(m => m.san),
      promising: move.cp != null && move.cp >= -50 && move.drop != null && move.drop <= 50 && !move.judgment,
    }]
  })
}

export type Sacrifice = ReturnType<typeof sacrifices>[number]
export const keyOf = (move: Sacrifice) => move.id + '-' + move.ply

export function verdict(played: string, lines: Line[]) {
  const [best, alternative] = lines
  if (!best || !alternative) return 'No alternative to compare'
  if (best.moves[0] !== played) return 'Stockfish prefers another move'
  if (best.unit === 'mate' ? best.score <= 0 : best.score < -50) return 'The position is still worse'
  if (alternative.unit === 'mate' ? alternative.score > 0 : alternative.score >= 300)
    return 'Another move also wins'
  if (best.unit === 'cp' && alternative.unit === 'cp' && best.score - alternative.score < 80)
    return 'Another move is close'
  return 'Brilliant'
}

export interface Review {
  lines: Line[]
  verdict: ReturnType<typeof verdict>
}

export function scoreLabel(line: Line) {
  if (line.unit === 'mate') return (line.score > 0 ? 'M' : '−M') + Math.abs(line.score)
  return (line.score > 0 ? '+' : '') + (line.score / 100).toFixed(2)
}

export const talGoal = (games: number) => Math.max(2, Math.ceil(games / 100))

export type Reviews = Map<string, Review>

export function brilliantGames(games: { sacrifices: Sacrifice[] }[], reviews: Reviews) {
  return games.filter(g => g.sacrifices.some(m => reviews.get(keyOf(m))?.verdict === 'Brilliant')).length
}
