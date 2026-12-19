import { type Game, type Ply, isError } from './game.ts'

export interface Branch {
  move?: Ply
  games: Game[]
  children: Map<string, Branch>
}

export function tree(games: Game[]) {
  const root: Branch = { games: [], children: new Map() }
  for (const g of games) {
    let node = root
    node.games.push(g)
    for (const move of g.moves.slice(0, 40)) {
      let child = node.children.get(move.san)
      if (!child) {
        child = { move, games: [], children: new Map() }
        node.children.set(move.san, child)
      }
      child.games.push(g)
      node = child
    }
  }
  return root
}

export function trouble(games: Game[], depth: number) {
  const errors = new Map<string, { game: Game, move: Ply }[]>()
  for (const game of games) {
    for (const move of game.us) {
      if (move.ply <= depth || move.ply > 40 || !isError(move)) continue
      const key = move.fen.split(' ').slice(0, 4).join(' ') + move.san
      const group = errors.get(key) ?? []
      group.push({ game, move })
      errors.set(key, group)
    }
  }
  return [...errors.values()].sort((a, b) => b.length - a.length)[0] ?? []
}
