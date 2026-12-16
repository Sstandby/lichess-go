import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { indexMethods, search, type SearchEntry } from './search.ts'

const reference = readFileSync(new URL('../../../../api/operations.md', import.meta.url), 'utf8')
const methods = indexMethods(reference)
const pages: SearchEntry[] = [{ name: 'Player lookup', keywords: 'profile rating' }]

test('each documented method has a unique qualified name and a Go source link', () => {
  const count = reference.match(/(\d+) Go methods/)
  assert.ok(count)
  assert.equal(methods.length, Number(count[1]))
  assert.equal(new Set(methods.map(method => method.name)).size, methods.length)
  for (const method of methods) {
    assert.match(method.name, /^\w+\.\w+$/)
    assert.match(method.source, /\.go#L\d+$/)
  }
})

test('an empty query lists only pages and matching pages precede methods', () => {
  assert.deepEqual(search('  ', pages, methods), pages)
  const results = search('  RATING  player ', pages, methods)
  assert.equal(results[0], pages[0])
  assert.ok(results.some(item => item.name === 'FIDE.Ratings'))
})

test('all search terms must match the same method, operation ID or endpoint', () => {
  const results = search('GET apiGamesUser /games/user', pages, methods)
  assert.deepEqual(results.map(item => item.name), ['Games.ByUser', 'Games.ByUserPGN'])
  assert.deepEqual(search('POST apiGamesUser', pages, methods), [])
})
