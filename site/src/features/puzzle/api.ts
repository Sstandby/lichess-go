import { request } from '../../lichess/client'

export interface Puzzle {
  game: {
    pgn: string
    id?: string
    clock?: string
    perf?: { name: string }
    players?: { name: string, title?: string, color: 'white' | 'black', rating: number }[]
  }
  puzzle: {
    id: string
    fen?: string
    rating: number
    solution: string[]
    plays?: number
    themes?: string[]
    lastMove?: string
    initialPly?: number
  }
}

export const themes = {
  mateIn1: 'Mate in one',
  defensiveMove: 'Defensive moves',
  opening: 'Opening',
  middlegame: 'Middlegame',
  endgame: 'Endgame',
}

export type Angle = keyof typeof themes

export interface ExampleGame {
  gameId: string
  ply: number
  color: 'white' | 'black'
  move?: string
  reason: string
}

export interface Review {
  checked: number
  standard: number
  analyzed: number
  themes: { angle: Angle, games: ExampleGame[] }[]
}

export function reviewGames(player: string, limit: number, signal: AbortSignal) {
  return request<Review>('review', player, String(limit), signal)
}

export function getPuzzle(signal: AbortSignal, angle?: Angle) {
  return request<Puzzle>('puzzle', angle, '', signal)
}
