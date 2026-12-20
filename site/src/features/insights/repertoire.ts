import type { MoveLabel } from './game.ts'
import type { Summary } from './summary.ts'
import type { Position } from './training.ts'

export function branches(games: Summary[], depth: number) {
  const options = new Map<string, Summary[]>()
  if (depth >= 40) return options
  for (const g of games) {
    const san = g.line[depth]
    if (!san) continue
    const group = options.get(san) ?? []
    group.push(g)
    options.set(san, group)
  }
  return options
}

export function continuation(game: Summary, depth: number, fen: string): Position {
  const ply = depth + 1
  return {
    id: game.id, color: game.color, opponent: game.opponent, date: game.start, rating: game.rating,
    fen, ply, move: game.line[depth], best: game.suggestions.find(m => m.ply === ply)?.best,
    judgment: undefined, themes: [], line: game.line.slice(depth, depth + 8),
  }
}

export function trouble(games: Summary[], depth: number) {
  const errors = new Map<string, { game: Summary, move: MoveLabel }[]>()
  for (const game of games) {
    for (const move of game.mistakes) {
      if (move.ply <= depth || move.ply > 40 || !game.openingErrors.includes(move.ply)) continue
      const key = move.fen.split(' ').slice(0, 4).join(' ') + move.move
      const group = errors.get(key) ?? []
      group.push({ game, move: { ply: move.ply, san: move.move } })
      errors.set(key, group)
    }
  }
  return [...errors.values()].sort((a, b) => b.length - a.length)[0] ?? []
}
