import type { Win } from './api'

export interface Opponent {
  id: string
  name: string
  title: string
  games: Win[]
}

export function byOpponent(wins: Win[]): Opponent[] {
  const opponents = new Map<string, Opponent>()
  for (const game of wins) {
    const { opponent: id, name, title } = game
    const player = opponents.get(id)
    if (player) player.games.push(game)
    else opponents.set(id, { id, name: name || id, title, games: [game] })
  }
  return [...opponents.values()].sort((a, b) => b.games.length - a.games.length || b.games[0].createdAt - a.games[0].createdAt)
}

export function number(n: number) {
  return n.toLocaleString('en-US')
}

export function byTitle(players: Opponent[]) {
  const summary = new Map<string, { title: string, opponents: number, wins: number }>()
  for (const { title, games } of players) {
    const row = summary.get(title) ?? { title, opponents: 0, wins: 0 }
    row.opponents++
    row.wins += games.length
    summary.set(title, row)
  }
  return [...summary.values()].sort((a, b) => b.wins - a.wins || a.title.localeCompare(b.title))
}
