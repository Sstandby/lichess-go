import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { parseLine, type Line } from '../engine.ts'
import { replay, type ExportGame } from '../game.ts'
import { summarize } from '../summary.ts'
import { dna } from '../style.ts'
import { sacrificeRate } from '../personality/styles.ts'
import { keyOf, reviewSacrifice, sacrifices, verdict, type Reviews } from './analysis.ts'

const games: ExportGame[] = JSON.parse(gunzipSync(readFileSync(new URL('../thibault.json.gz', import.meta.url))).toString())
const sample = (id: string) => replay(games.find(g => g.id === id)!, 'thibault')!
const line = (score: number, move: string, unit: Line['unit'] = 'cp'): Line => ({ score, unit, moves: [move] })

test('an accepted sacrifice records the actual position and the next turn, even without analysis', () => {
  const [bishop] = sacrifices(sample('9Qtj3lw7'))
  assert.equal(bishop.cost, 2)
  assert.equal(bishop.ply, 35)
  assert.deepEqual(bishop.line, ['Bxb7+', 'Nxb7', 'Qa6'])
  assert.equal(bishop.promising, true)
  assert.equal(sacrifices(sample('XGmiiran'))[0].promising, false)
  const [queen] = sacrifices(sample('522ZpwM4'))
  assert.equal(queen.color, 'black')
  assert.equal(queen.cost, 6)
  assert.deepEqual(sacrifices(sample('L4Pn8kIB'))[0].line, ['Qe8', 'Qxe8#'])
})

test('an immediate trade or a recapture that recovers the material is excluded', () => {
  const g = sample('9Qtj3lw7')
  const m = g.us.find(m => m.ply === 35)!
  m.captured = 'n'
  assert.deepEqual(sacrifices(g), [])
  m.captured = 'p'
  g.moves[m.ply + 1].captured = 'p'
  assert.deepEqual(sacrifices(g), [])
})

test('only a sound first choice with a clear advantage over the alternative earns a brilliant', () => {
  const classify = (best: Line, other?: Line) => verdict('a6b7', other ? [best, other] : [best])
  assert.equal(classify(line(482, 'a6b7'), line(260, 'd3c3')), 'Brilliant')
  assert.equal(classify(line(-50, 'a6b7'), line(-130, 'd3c3')), 'Brilliant')
  assert.equal(classify(line(3, 'a6b7', 'mate'), line(110, 'd3c3')), 'Brilliant')
  assert.equal(classify(line(10, 'a6b7'), line(-2, 'd3c3', 'mate')), 'Brilliant')
  assert.notEqual(classify(line(4, 'a6b7', 'mate'), line(6, 'd3c3', 'mate')), 'Brilliant')
  assert.notEqual(classify(line(1, 'a6b7', 'mate'), line(300, 'd3c3')), 'Brilliant')
  assert.notEqual(classify(line(-51, 'a6b7'), line(-600, 'd3c3')), 'Brilliant')
  assert.notEqual(classify(line(0, 'a6b7'), line(-79, 'd3c3')), 'Brilliant')
  assert.notEqual(classify(line(100, 'd3c3'), line(0, 'a6b7')), 'Brilliant')
  assert.notEqual(classify(line(100, 'a6b7')), 'Brilliant')
})

test('Stockfish lines must be exact, at target depth and contain valid UCI moves', () => {
  const message = 'info depth 14 seldepth 23 multipv 2 score mate -5 nodes 130 time 1 pv d3c3 d7c6'
  assert.deepEqual(parseLine(message), { index: 1, line: { unit: 'mate', score: -5, moves: ['d3c3', 'd7c6'] } })
  for (const invalid of ['lowerbound nodes', 'upperbound nodes']) assert.equal(parseLine(message.replace('nodes', invalid)), undefined)
  assert.equal(parseLine(message.replace('depth 14', 'depth 13')), undefined)
  assert.equal(parseLine(message.replace('d3c3', '---')), undefined)
})

test('a favorable sacrifice can differ from the best move and from a brilliant', () => {
  const lines = [line(170, 'd3c3'), line(140, 'd3d4')]
  const favorable = reviewSacrifice({ lines, played: line(100, 'a6b7') })
  assert.equal(favorable.outcome, 'advantage')
  assert.notEqual(favorable.verdict, 'Brilliant')
  assert.equal(reviewSacrifice({ lines, played: line(99, 'a6b7') }).outcome, 'other')
  const brilliant = reviewSacrifice({ lines: [line(0, 'a6b7'), line(-95, 'd3d4')], played: line(0, 'a6b7') })
  assert.equal(brilliant.verdict, 'Brilliant')
  assert.equal(brilliant.outcome, 'other')
})

test('blunders measure lost winning chances even if the player is still ahead', () => {
  const review = (best: Line, played: Line) => reviewSacrifice({ lines: [best], played })
  const miss = review(line(420, 'd3c3'), line(119, 'a6b7'))
  assert.equal(miss.outcome, 'blunder')
  assert.equal(miss.drop.toFixed(1), '21.7')
  assert.equal(review(line(-700, 'd3c3'), line(-1, 'a6b7', 'mate')).outcome, 'other')
  assert.equal(review(line(0, 'd3c3'), line(-1, 'a6b7', 'mate')).outcome, 'blunder')
  assert.equal(review(line(4, 'd3c3', 'mate'), line(6, 'a6b7', 'mate')).outcome, 'advantage')
})

function archive(advantages: number, blunders: number, total: number) {
  const game = summarize(sample('9Qtj3lw7'))
  const [move] = game.sacrifices
  const sacrifices = Array.from({ length: total }, (_, i) => ({ ...move, ply: move.ply + 2 * i }))
  const reviews: Reviews = new Map()
  sacrifices.forEach((m, i) => {
    const played = line(i < advantages ? 150 : i < advantages + blunders ? -500 : 0, move.uci)
    reviews.set(keyOf(m), reviewSacrifice({ lines: [line(160, 'd3c3'), played], played }))
  })
  return { games: [{ ...game, sacrifices }], reviews }
}

test('Sons of Tal counts every accepted sacrifice, including multiple moves in the same game', () => {
  const { games, reviews } = archive(2, 0, 8)
  const other = summarize(sample('XGmiiran'))
  const role = dna(games, reviews).role
  assert.equal(role?.name, 'Sons of Tal')
  assert.equal(role?.n, 2)
  assert.equal(role?.d, 8)
  assert.equal(dna([...games, { ...other, sacrifices: [] }], reviews).role?.name, 'Sons of Tal')
  const partial = dna([...games, other], reviews)
  assert.equal(partial.sacrifices.checked, 8)
  assert.equal(partial.sacrifices.total, 9)
  assert.equal(partial.sacrifices.role, undefined)
  assert.equal(dna([other], reviews).sacrifices.checked, 0)
})

test('sacrifice styles require eight checks and exact thresholds, with blunders taking priority', () => {
  function style(advantage: number, blunders: number, total: number) {
    const { games, reviews } = archive(advantage, blunders, total)
    return dna(games, reviews).sacrifices.role?.name
  }
  assert.equal(style(0, 0, 0), undefined)
  assert.equal(style(7, 0, 7), undefined)
  assert.equal(style(0, 7, 7), undefined)
  assert.equal(style(2, 4, 9), undefined)
  assert.equal(style(2, 3, 8), 'Sons of Tal')
  assert.equal(style(0, 4, 8), 'The Blunderfather')
  assert.equal(style(2, 4, 8), 'The Blunderfather')
  assert.equal(style(249, 0, 1000), undefined)
})

test('a rounded display value never claims the player reached a threshold early', () => {
  const { games, reviews } = archive(2, 0, 8)
  const [tal, blunders] = dna(games, reviews).sacrifices.patterns
  assert.equal(sacrificeRate(tal), '25%')
  assert.equal(sacrificeRate(blunders), '0%')
  assert.equal(sacrificeRate({ ...tal, n: 2499, d: 10000 }), '<25%')
  assert.equal(sacrificeRate({ ...blunders, n: 4999, d: 10000 }), '<50%')
})
