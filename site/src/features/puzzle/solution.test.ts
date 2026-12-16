import assert from 'node:assert/strict'
import test from 'node:test'
import { puzzleLine } from './solution.ts'

test('puzzle solution starts after the supplied PGN and supports a supplied FEN', () => {
  const input = { game: { pgn: 'e4 e5' }, puzzle: { id: 'abc', rating: 1200, solution: ['g1f3', 'b8c6'] } }
  const line = puzzleLine(input)
  assert.deepEqual(line.moves.map(m => m.san), ['Nf3', 'Nc6'])
  assert.equal(puzzleLine({ game: { pgn: '' }, puzzle: { ...input.puzzle, fen: line.start } }).start, line.start)
})

test('FEN with a reset counter retains the source move number for Black', () => {
  const puzzle = {
    id: 'example', rating: 1500, initialPly: 78,
    fen: '2k2N2/3n2p1/1p5p/3Q4/P1P3P1/7P/5P1R/2q1n2K b - - 0 1', solution: ['e1d3', 'h1g2'],
  }
  const { moves } = puzzleLine({ game: { pgn: '' }, puzzle })
  assert.equal(moves[0].before.split(' ')[5], '40')
  assert.equal(moves[1].before.split(' ')[5], '41')
})

test('no puzzle can be marked solved without a solution', () => {
  assert.throws(() => puzzleLine({ game: { pgn: 'e4' }, puzzle: { id: 'a', rating: 1350, solution: [] } }), /no solution/)
})
