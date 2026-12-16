import { request } from '../../lichess/client'

export interface GamePlayer {
  user?: { name: string }
  name?: string
  rating?: number
}

interface Game {
  id: string
  speed: string
  players: { white: GamePlayer, black: GamePlayer }
  clock?: { initial: number, increment: number }
}

export interface OpeningResult {
  checked: number
  matches: Game[]
}

export function findGames(channels: string[], san: string) {
  return request<OpeningResult>('opening', channels.join(' '), san)
}
