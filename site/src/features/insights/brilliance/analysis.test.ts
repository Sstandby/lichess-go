import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { parseLine, type Line } from '../engine.ts'
import { replay, type ExportGame } from '../game.ts'
import { summarize } from '../summary.ts'
import { dna } from '../style.ts'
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

test('Sons of Tal counts games once and only includes verified moves in the current selection', () => {
  const first = summarize(sample('9Qtj3lw7'))
  const second = summarize(sample('XGmiiran'))
  const move = first.sacrifices[0]
  const extra = { ...move, ply: move.ply + 2 }
  const oneGame = { ...first, sacrifices: [move, extra] }
  const reviews: Reviews = new Map()
  const games = [oneGame, second]
  assert.equal(dna(games, reviews).roles[0].earned, false)
  const played = line(482, move.uci)
  const brilliant = reviewSacrifice({ lines: [played, line(260, 'd3c3')], played })
  for (const m of oneGame.sacrifices) reviews.set(keyOf(m), brilliant)
  assert.equal(dna(games, reviews).roles[0].n, 1)
  assert.equal(dna(games, reviews).roles[0].earned, false)
  reviews.set(keyOf(second.sacrifices[0]), brilliant)
  assert.equal(dna(games, reviews).role?.name, 'Sons of Tal')
  assert.equal(dna([first], reviews).roles[0].earned, false)
  const others = Array.from({ length: 199 }, (_, i) => ({ ...first, id: 'other-' + i, sacrifices: [] }))
  assert.equal(dna([...games, ...others.slice(1)], reviews).role?.name, 'Sons of Tal')
  assert.equal(dna([...games, ...others], reviews).roles[0].earned, false)
})
