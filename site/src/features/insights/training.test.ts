import test from 'node:test'
import assert from 'node:assert/strict'
import { asSAN, mistakes, predictions, schedule } from './training.ts'
import { replay } from './game.ts'

const game = replay({
  id: 'demo', variant: 'standard', speed: 'rapid', createdAt: 1, lastMoveAt: 2,
  status: 'mate', winner: 'black', moves: 'f3 e5 g4 Qh4#',
  players: { white: { user: { id: 'a' } }, black: { user: { id: 'b' } } },
  analysis: [{}, {}, { best: 'e2e4', judgment: { name: 'Blunder' } }],
}, 'a')!

test('a drill starts before the player’s mistake and keeps the actual continuation', () => {
  const [p] = mistakes([game])
  assert.deepEqual(p.line, ['g4', 'Qh4#'])
  assert.equal(asSAN(p.fen, 'g2g4'), 'g4')
  assert.equal(asSAN(p.fen, p.best!), 'e4')
  assert.equal(asSAN(p.fen, 'e5e4'), undefined)
  assert.deepEqual(predictions([game, { ...game, id: 'older' }]).map(p => p.id), ['older', 'demo'])
})

test('matched answers increase the interval and a miss resets it', () => {
  const [p] = mistakes([game])
  const day = 86400000
  const a = schedule(undefined, p, true, 0)
  const b = schedule(a, p, true, a.due)
  const c = schedule(b, p, false, b.due)
  assert.equal(a.due, day)
  assert.equal(b.due, day * 4)
  assert.equal(c.due - b.due, 600000)
  assert.equal(c.streak, 0)
})
