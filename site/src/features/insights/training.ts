import { Chess } from 'chess.js'
import { type Game, type Ply, isError } from './game.ts'

export function position(g: Game, m: Ply) {
  return {
    id: g.id, color: g.color, opponent: g.opponent, date: g.start, rating: g.rating, ply: m.ply,
    fen: m.fen, move: m.san, best: m.best, themes: m.themes, judgment: m.judgment,
    line: g.moves.slice(m.ply - 1, m.ply + 7).map(move => move.san),
  }
}

export type Position = ReturnType<typeof position>
export const positionKey = (p: Position) => p.id + '-' + p.ply
export interface Review { position: Position, due: number, streak: number }
export type Schedule = Record<string, Review>

export function schedule(previous: Review | undefined, p: Position, matched: boolean, now: number): Review {
  const streak = matched ? (previous?.streak ?? 0) + 1 : 0
  const minutes = streak ? [1, 3, 7, 14, 30][Math.min(4, streak - 1)] * 1440 : 10
  return { position: p, due: now + minutes * 60000, streak }
}

export function mistakes(games: Game[]) {
  return games.flatMap(g => g.us.filter(m => isError(m) || m.themes.includes('Back-rank mate')).map(m => position(g, m)))
    .sort((a, b) => Number(!!b.themes.length) - Number(!!a.themes.length) || Number(!!b.best) - Number(!!a.best))
}

export function predictions(games: Game[]) {
  return games.flatMap(g => {
    const candidates = g.us.filter(m => m.ply >= 12 && m.ply <= g.moves.length - 4)
    const move = candidates.find(m => m.best) ?? candidates[Math.floor(candidates.length / 2)] ?? g.us.at(-1)
    return move ? [position(g, move)] : []
  }).reverse()
}

export function asSAN(fen: string, move: string) {
  try {
    return new Chess(fen).move(move).san
  } catch {
    return undefined
  }
}

export function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch { return false }
}
