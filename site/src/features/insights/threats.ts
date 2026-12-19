import { Chess, type Color, type Square } from 'chess.js'
import type { Ply } from './game.ts'

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const square = (file: number, rank: number) => ('abcdefgh'[file] + rank) as Square
const file = (s: Square) => s.charCodeAt(0) - 97

function pin(board: Chess, from: Square, us: Color, diagonal: boolean, straight: boolean) {
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
    if (x === 0 && y === 0 || !(x && y ? diagonal : straight)) continue
    let blocked = false
    for (let f = file(from) + x, r = +from[1] + y; f >= 0 && f < 8 && r > 0 && r <= 8; f += x, r += y) {
      const piece = board.get(square(f, r))
      if (!piece) continue
      if (piece.color !== us) break
      if (blocked) {
        if (piece.type === 'k' || piece.type === 'q') return true
        break
      }
      blocked = true
    }
  }
  return false
}

// Only tag structures seen in the actual reply. These are review prompts,
// not proof that the opponent's continuation was forced.
export function threats(moves: Ply[], ply: number) {
  const reply = moves[ply]
  if (!reply) return []
  const tags = new Set<string>()
  const before = new Chess(reply.fen)
  const them = before.turn()
  const us = them === 'b' ? 'w' : 'b'
  const after = new Chess(reply.fen)
  after.move(reply.san)
  const targets = after.board().flat().filter(p => p && p.color === us && value[p.type] >= 3)
  if (reply.piece === 'n' && targets.filter(p => p && after.attackers(p.square, them).includes(reply.to)).length >= 2)
    tags.add('Knight fork')
  if ('brq'.includes(reply.piece) && pin(after, reply.to, us, reply.piece !== 'r', reply.piece !== 'b'))
    tags.add('Pin')
  for (const p of targets) {
    if (!p) continue
    const old = before.attackers(p.square, them)
    if (after.attackers(p.square, them).some(s => s !== reply.to && !old.includes(s) && 'brq'.includes(after.get(s)?.type ?? '-')))
      tags.add('Discovered attack')
  }
  if (reply.captured && reply.captured !== 'p' && !before.isAttacked(reply.to, us)) tags.add('Loose piece')
  const back = us === 'w' ? '1' : '8'
  if (reply.san.endsWith('#') && 'rq'.includes(reply.piece) && reply.to[1] === back &&
      targets.some(p => p?.type === 'k' && p.square[1] === back)) tags.add('Back-rank mate')
  const response = moves[ply + 1]
  if (reply.to === (us === 'w' ? 'f2' : 'f7') && reply.captured && value[reply.piece] > value[reply.captured] &&
      response?.to === reply.to && response.captured === reply.piece) tags.add('f2 / f7 sacrifice')
  if (reply.piece === 'p') {
    const rank = +reply.to[1]
    const forward = them === 'w' ? 1 : -1
    if ((rank - 4.5) * forward >= 1.5 && !after.board().flat().some(p => p?.type === 'p' && p.color === us &&
        Math.abs(file(p.square) - file(reply.to)) <= 1 && (+p.square[1] - rank) * forward > 0)) tags.add('Passed pawn')
  }
  const follow = moves[ply + 2]
  if (response && follow?.captured && follow.to !== response.to) {
    const defender = response.uci.slice(0, 2) as Square
    const guards = after.attackers(follow.to, us)
    if (guards.length === 1 && guards[0] === defender && !new Chess(follow.fen).isAttacked(follow.to, us)) {
      if (reply.check || reply.to === response.to) tags.add('Deflection')
      if (reply.captured && response.captured && before.attackers(reply.to, us).includes(defender)) tags.add('Overload')
    }
  }
  return [...tags]
}
