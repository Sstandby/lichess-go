import { request } from '../../lichess/client'

export interface Player {
  id: string
  username: string
  title?: string
  disabled?: boolean
  createdAt?: number
  playTime?: { total: number }
  profile?: { realName?: string }
  count?: { all: number, win: number, draw: number, loss: number }
  perfs?: Record<string, { rating: number, games: number, prov?: boolean }>
}

export interface RatingHistory {
  name: string
  points?: [year: number, month: number, day: number, rating: number][]
}

export interface Win {
  gameId: string
  opponent: string
  name: string
  title: string
  rating?: number
  color: 'black' | 'white'
  createdAt: number
  perf: string
  opening?: string
  rated: boolean
}

export interface Cursor {
  time: number
  ids: string[]
}

interface Batch {
  checked: number
  cursor: Cursor
  wins: Win[] | null
}

export function getPlayer(id: string, signal: AbortSignal) {
  return request<Player>('player', id, '', signal)
}

export const examplePlayer = 'DrNykterstein'

export async function getRatingHistory(id: string, signal: AbortSignal) {
  const history = await request<RatingHistory[]>('ratings', id, '', signal)
  if (id === examplePlayer.toLowerCase() && !history?.some(entry => entry.points?.length)) {
    const snapshot = await import('./drnykterstein-2026-12-16.json')
    return { history: snapshot.default as RatingHistory[], captured: 'Dec 16, 2026' }
  }
  return { history: history ?? [] }
}

export function scanWins(player: string, cursor: Cursor | null, signal: AbortSignal, onBatch: (batch: Batch) => void) {
  return request<boolean>('wins', player, JSON.stringify(cursor), signal, data => onBatch(JSON.parse(data)))
}
