import assert from 'node:assert/strict'
import test from 'node:test'
import { username } from './username.ts'

test('player lookup accepts handles and Lichess profile URLs only', () => {
  for (const input of ['Hero_1', ' @Hero_1 ', 'https://lichess.org/@/Hero_1/']) {
    assert.equal(username(input), 'Hero_1')
  }
  for (const input of [' ', 'one/two', 'https://example.org/@/Hero_1', '@@Hero_1']) {
    assert.equal(username(input), '')
  }
})
