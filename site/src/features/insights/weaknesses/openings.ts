import type { Side } from '../game.ts'
import type { Summary } from '../summary.ts'

export type Grouping = 'openings' | 'variations' | 'moves'

export function results(games: Summary[]) {
  let wins = 0, draws = 0
  for (const game of games) {
    if (game.result === 'win') wins++
    if (game.result === 'draw') draws++
  }
  const points = wins + draws / 2
  return { wins, draws, losses: games.length - wins - draws, points, score: games.length ? points / games.length : 0 }
}

export function underperforms(record: ReturnType<typeof results>, baseline: number) {
  const { wins, losses, draws, score } = record
  return wins + draws + losses >= 3 && losses >= 2 && (score < .5 || baseline - score >= .05 - Number.EPSILON)
}

function opponentPly(side: Side, move: number) {
  return 2 * move - Number(side === 'black')
}

function groupName(game: Summary, mode: Grouping, move: number) {
  if (mode === 'moves') {
    const ply = opponentPly(game.color, move)
    if (game.line.length < ply) return
    return game.line.slice(0, ply).map((san, i) => i % 2 ? san : `${i / 2 + 1}. ${san}`).join(' ')
  }
  const opening = game.opening
  if (!opening) return
  const name = opening.name.trim()
  if (!name) return
  if (mode === 'openings') return name.split(':', 1)[0].trim()
  return `${opening.eco} · ${name}`
}

export function openings(games: Summary[], mode: Grouping, move: number) {
  const sides = { white: [] as Summary[], black: [] as Summary[] }
  for (const game of games) sides[game.color].push(game)
  const rows = (['white', 'black'] as const).flatMap(color => {
    const baseline = results(sides[color]).score
    const groups = new Map<string, Summary[]>()
    for (const g of sides[color]) {
      const name = groupName(g, mode, move)
      if (!name) continue
      const group = groups.get(name) ?? []
      group.push(g)
      groups.set(name, group)
    }
    return [...groups].map(([name, games]) => {
      const record = results(games)
      return {
        name, color, games, baseline, ...record, weak: underperforms(record, baseline),
        deficit: Math.max(.5, baseline) * games.length - record.points,
      }
    })
  })
  rows.sort((a, b) => Number(b.weak) - Number(a.weak) || b.deficit - a.deficit ||
    b.losses - a.losses || a.name.localeCompare(b.name))
  return { rows, missing: games.length - rows.reduce((sum, row) => sum + row.games.length, 0) }
}

export type OpeningRow = ReturnType<typeof openings>['rows'][number]

export function examplePly(game: Summary, mode: Grouping, move: number) {
  if (mode === 'moves') return opponentPly(game.color, move)
  const ply = game.opening?.ply || 6
  const ourTurn = ply % 2 === (game.color === 'white' ? 0 : 1)
  return Math.max(1, Math.min(game.line.length, ply + Number(!ourTurn)))
}
