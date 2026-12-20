import test from 'node:test'
import assert from 'node:assert/strict'
import { replay } from './game.ts'
import { summarize } from './summary.ts'
import { branches, trouble } from './repertoire.ts'

test('branches distinguish identical moves played after different replies', () => {
  const games = ['e4 e5 Nf3', 'e4 c5 Nf3', 'e4 e5 Nf3'].map((moves, i) => replay({
    id: 'game' + i, variant: 'standard', speed: 'blitz', status: 'draw', moves,
    createdAt: 0, lastMoveAt: 1, players: { white: { user: { id: 'user' } }, black: {} },
    analysis: [{}, {}, { judgment: { name: 'Mistake' } }],
  }, 'user')!).map(summarize)
  const branch = branches(games, 0).get('e4')!
  assert.equal(branch.length, 3)
  assert.equal(branches(branch, 1).get('c5')!.length, 1)
  assert.equal(trouble(games, 2).length, 2)
  assert.equal(trouble(games, 3).length, 0)
})
