import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { replay, type ExportGame, type Outcome, type Side } from '../game.ts'
import { summarize, type Summary } from '../summary.ts'
import { examplePly, openings, results, underperforms } from './openings.ts'
import { difficultMatchups, recurring } from './patterns.ts'

const raw: ExportGame = {
  id: 'italian', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', speed: 'blitz', variant: 'standard',
  players: { white: { user: { id: 'w' } }, black: { user: { id: 'b' } } },
  winner: 'black', status: 'resign', createdAt: 1000, lastMoveAt: 2000,
  opening: { name: 'Italian Game: Giuoco Piano', eco: 'C50', ply: 6 },
}
const summary = (data: Partial<ExportGame> = {}, color: Side = 'white') =>
  summarize(replay({ ...raw, ...data }, color[0])!)
const games = (base: Summary, ...results: Outcome[]) => results.map((result, i) => ({ ...base, id: base.id + i, result }))

test('score credits half a point per draw and flags only repeated losses', () => {
  const group = games(summary(), 'win', 'loss', 'loss', 'draw')
  assert.deepEqual(results(group), { wins: 1, draws: 1, losses: 2, points: 1.5, score: .375 })
  assert.equal(underperforms(results(group), .33), true)
  assert.equal(underperforms(results(group.slice(1, 3)), .7), false)
  assert.equal(underperforms(results(games(summary(), 'draw', 'draw', 'loss')), .75), false)
  const even = results(games(summary(), 'win', 'win', 'loss', 'loss'))
  assert.equal(underperforms(even, .55), true)
  assert.equal(underperforms(even, .54), false)
})

test('families combine variations without combining sides or inflating the baseline for missing names', () => {
  const other = summary({ id: 'other', opening: { ...raw.opening!, name: 'Italian Game: Two Knights Defense' } })
  const sample = [
    ...games(summary(), 'draw', 'loss', 'loss'),
    ...games(other, 'win', 'win'),
    summary({ id: 'no-name', opening: undefined }),
    summary({}, 'black'),
  ]
  const { rows, missing } = openings(sample, 'openings', 3)
  assert.equal(missing, 1)
  assert.deepEqual(rows.map(row => [row.name, row.color, row.games.length, row.baseline]),
    [['Italian Game', 'white', 5, 2.5 / 6], ['Italian Game', 'black', 1, 1]])
  const named = openings(sample, 'variations', 3).rows
  assert.equal(named.length, 3)
  assert.equal(named[0].name, 'C50 · Italian Game: Giuoco Piano')
  assert.equal(named[0].weak, true)
  assert.equal(named[0].games.length, 3)
})

test('move orders include unnamed games up to the opponent’s turn and skip short games', () => {
  const sample = [summary({ opening: undefined }), summary({}, 'black'), summary({ moves: 'e4 e5' })]
  const { rows, missing } = openings(sample, 'moves', 3)
  assert.equal(missing, 1)
  assert.deepEqual(rows.map(r => r.name), ['1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5', '1. e4 e5 2. Nf3 Nc6 3. Bc4'])
  assert.deepEqual(rows.map(r => examplePly(r.games[0], 'moves', 3)), [6, 5])
  assert.equal(examplePly(sample[1], 'variations', 3), 7)
  assert.equal(examplePly(sample[2], 'openings', 3), 2)
  assert.equal(openings(sample, 'moves', 5).rows.length, 0)
})

test('phase errors and tactical replies count games once and exclude unevaluated phases', () => {
  const error = { judgment: { name: 'Mistake' } }
  const g = summary({ analysis: [error, {}, error, {}, { eval: 0 }], division: { middle: 4 } })
  for (const m of g.mistakes) m.themes = ['Pin']
  const sample = [...games(g, 'loss', 'loss'), summary({ analysis: [{ eval: 0 }] }), summary()]
  const patterns = recurring(sample, new Map())
  const phase = patterns.find(r => r.name === 'Opening errors')!
  assert.deepEqual([phase.total, phase.entries.length, phase.entries[0].move?.ply], [3, 2, 1])
  const pin = patterns.find(r => r.name === 'Pin')!
  assert.deepEqual([pin.total, pin.entries.length], [2, 2])
  assert.equal(patterns.some(r => r.name === 'Middlegame errors'), false)
  assert.deepEqual(recurring([summary(), summary()], new Map()), [])
})

test('non-wins after an advantage include draws, while timeouts stay separate from flags', () => {
  const g = summary({ analysis: [{ eval: 355 }], status: 'outoftime' })
  const sample = [...games(g, 'loss', 'win', 'loss', 'draw'), summary({ status: 'timeout' })]
  const patterns = recurring(sample, new Map())
  assert.equal(patterns.find(r => r.name === 'Missed wins')?.entries.length, 3)
  assert.equal(patterns.find(r => r.name === 'Lost on time')?.entries.length, 2)
})

test('clock errors, missed wins and level endings link to their own positions in the same game', () => {
  const blunder = { eval: -200, judgment: { name: 'Blunder' } }
  const g = summary({ analysis: [{ eval: 310 }, {}, blunder, { eval: 14 }, blunder],
    division: { middle: 1, end: 3 }, clock: { initial: 60, increment: 0 },
    clocks: [6000, 6000, 5000, 5000, 400], status: 'outoftime' })
  const patterns = recurring(games(g, 'loss', 'loss'), new Map())
  const ply = (name: string) => patterns.find(r => r.name === name)?.entries[0].move?.ply
  assert.equal(ply('Missed wins'), 1)
  assert.equal(ply('Blunders with time left'), 3)
  assert.equal(ply('Lost equal endgames'), 4)
  assert.equal(ply('Blunders in time trouble'), 5)
  assert.equal(ply('Lost on time'), 7)
})

test('matchups compare the selected games and skip unknown ratings and universal groups', () => {
  const base = summary()
  const sample = [...games({ ...base, opponents: ['Tactical'] }, 'loss', 'loss', 'draw'),
    ...games({ ...base, opponents: [], speed: 'rapid' }, 'win', 'win', 'win')]
  assert.deepEqual(difficultMatchups(sample).rows.map(r => r.name), ['Tactical', 'Blitz'])
  assert.deepEqual(difficultMatchups(sample.slice(0, 3)).rows, [])
})

test('the sample ranks the most costly family and identifies the exact defense to review', () => {
  const data: ExportGame[] = JSON.parse(gunzipSync(readFileSync(new URL('../thibault.json.gz', import.meta.url))).toString())
  const games = data.map(g => summarize(replay(g, 'thibault')!))
  const [family] = openings(games, 'openings', 3).rows
  assert.deepEqual([family.color, family.name, family.score, family.losses], ['white', "King's Gambit Accepted", .25, 12])
  const [variation] = openings(games, 'variations', 3).rows
  assert.equal(variation.name, "C34 · King's Gambit Accepted: Becker Defense")
  assert.equal(variation.losses, 3)
  assert.ok(variation.games.every(game => family.games.includes(game)))
})
