import assert from 'node:assert/strict'
import test from 'node:test'
import type { Win } from './api.ts'
import { byOpponent, byTitle } from './history.ts'

test('the opponent list keeps all wins and ranks players by wins then latest date', () => {
  function win(opponent: string, createdAt: number): Win {
    return { gameId: String(createdAt), opponent, name: opponent, title: 'FM', color: 'white', createdAt, perf: 'blitz', rated: true }
  }
  const players = byOpponent([win('A', 4), win('B', 3), win('C', 2), win('B', 1)])
  assert.deepEqual(players.map(player => player.id), ['B', 'A', 'C'])
  assert.deepEqual(players[0].games.map(game => game.gameId), ['3', '1'])
  assert.deepEqual(byTitle(players), [{ title: 'FM', opponents: 3, wins: 4 }])
})
