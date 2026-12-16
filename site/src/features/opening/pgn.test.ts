import assert from 'node:assert/strict'
import test from 'node:test'
import { openings, parseLine } from './pgn.ts'

test('all presets contain playable moves', () => {
  for (const { pgn } of openings) assert.ok(parseLine(pgn).moves.length > 0, pgn)
})

test('extracts the main line and normalizes annotations and castling', () => {
  const pgn = `[Event "Example"]
[Variant "Standard"]

1.e4 e5!? 2. Nf3 {a comment} Nc6 (2... d6) 3. Bc4 Bc5 $1 4. 0-0 *`
  assert.deepEqual(parseLine(pgn).moves.map(m => m.san), ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'])
})

test('keeps ten full moves including both sides castling', () => {
  const line = parseLine('1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7')
  assert.equal(line.moves.length, 20)
  assert.equal(line.moves[18].san, 'O-O-O')
})

test('rejects illegal moves, custom positions, variants and bad PGN without searching a shorter line', () => {
  for (const text of ['e4 e5 2. e6', 'e4 d', 'e4 e5 * 1. d4', '[Variant "Atomic"]\n\n1. e4', '1. e4 --',
    '[SetUp "1"]\n[FEN "8/8/8/8/8/8/1k6/4K3 w - - 0 1"]\n\n1. Kd2']) {
    assert.ok(parseLine(text).error, text)
    assert.equal(parseLine(text).moves.length, 0)
  }
  assert.deepEqual(parseLine('  ').moves, [])
})
