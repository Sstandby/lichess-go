import test from 'node:test'
import assert from 'node:assert/strict'
import { replay, type ExportGame } from './game.ts'
import { summarize, turns } from './summary.ts'
import { dna, heat, pieceActivity, profile, style, similarity } from './style.ts'
import { halfHour, loss, progress, sessions, timeStats } from './trends.ts'

const raw: ExportGame = {
  id: 'sample', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5', speed: 'blitz', variant: 'standard',
  clock: { initial: 180, increment: 2 }, clocks: [18000, 18000, 17800, 14200, 15400, 14400],
  players: { white: { user: { id: 'riley' } }, black: { user: { id: 'alex' } } },
  winner: 'white', status: 'resign', createdAt: 1000, lastMoveAt: 2000,
  analysis: [{ eval: -320 }, { eval: 100, judgment: { name: 'Blunder' } }, { eval: 0 }, { eval: 330 }],
}

test('scores moves from the selected side and subtracts increments from clock gains', () => {
  const black = replay(raw, 'Alex')!
  assert.equal(black.us[0].cp, -100)
  assert.equal(black.us[0].drop, 420)
  assert.deepEqual(black.us.map(m => m.spent), [undefined, 40, 0])
  assert.deepEqual([timeStats([summarize(black)]).long, timeStats([summarize(black)]).snap], [1, 1])
  assert.equal(loss(black).reason, 'Winning advantage lost')
  assert.equal(loss(black).move.ply, 2)
  assert.equal(loss({ ...black, status: 'outoftime' }).reason, 'Flag fell')
  assert.equal(progress([summarize(black)])[0].value, 1)
  assert.equal(progress([summarize(replay(raw, 'riley')!)])[0].value, 0)
  assert.equal(replay(raw, 'someone'), undefined)
})

test('missing evaluations and clocks stay unknown even in small samples', () => {
  const g = replay({ ...raw, analysis: [], clocks: [] }, 'alex')!
  assert.equal(loss(g).reason, 'No clear evaluation swing')
  assert.equal(dna([summarize(g)]).traits[3].score, undefined)
  assert.equal(progress([summarize(g)])[0].value, undefined)
  const summary = summarize(g)
  assert.equal(sessions([summary], [summary])[0].thinking, undefined)
  assert.deepEqual(heat([pieceActivity(g)], 'n', 'moves'), { c6: 1 })
  assert.equal(similarity(profile([style(g)]), profile([style({ ...g, rating: 2500 })])), 100)
})

test('session breaks and intervening unselected wins reset the streak', () => {
  const loss = replay(raw, 'alex')!
  const games = [0, 1, 2, 3, 4, 5].map(i => ({
    ...loss, start: 1000 + i * 2000 + (i === 5 ? halfHour : 0), end: 2000 + i * 2000 + (i === 5 ? halfHour : 0),
  }))
  games[2].result = 'win'
  const archive = games.reverse().map(summarize)
  const rows = sessions(archive, archive.filter(g => g.result === 'loss'))
  assert.deepEqual(rows.map(r => r.games.length), [5, 1, 1, 2, 0, 0, 0, 1])
})

test('identifies a knight fork after a mistake at the exact position', () => {
  const moves = 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7'
  const g = replay({ ...raw, moves, analysis: Array.from({ length: 8 }, (_, i) => i === 7 ? { judgment: { name: 'Mistake' } } : {}) }, 'alex')!
  assert.ok(g.us[3].themes.includes('Knight fork'))
  assert.match(g.us[3].fen, / b /)
})

test('en passant losses use the captured pawn’s square', () => {
  const g = replay({ ...raw, moves: 'e4 h6 e5 d5 exd6', analysis: [] }, 'alex')!
  assert.deepEqual(heat([pieceActivity(g)], 'p', 'lost'), { d5: 1 })
})

test('back-rank mates can be identified without counting a knight checkmate', () => {
  const moves = 'e4 e6 Nf3 d5 exd5 exd5 d4 Nf6 Bd3 Nc6 O-O Bg4 Re1+ Be7 Bg5 Nxd4 Bxf6 gxf6 Nbd2 Qd7 c3 Nxf3+ Nxf3 O-O-O Qc2 Bxf3 Bf5 Be4 Bxd7+ Rxd7 Qa4 Rg8 Rxe4 dxe4 Qxa7 Rgd8 Qa8#'
  const black = replay({ ...raw, moves, analysis: [] }, 'alex')!
  assert.ok(black.us.at(-1)?.themes.includes('Back-rank mate'))
  const g = replay({ ...raw, moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#', analysis: [] }, 'riley')!
  assert.equal(g.us.at(-1)?.themes.includes('Back-rank mate'), false)
})

test('the archive retains drills and clock data without keeping every board position', () => {
  const game = replay(raw, 'alex')!
  const summary = structuredClone(summarize(game))
  assert.ok(!('moves' in summary) && !('us' in summary) && !('theirs' in summary))
  assert.equal(summary.mistakes[0].fen, game.us[0].fen)
  assert.equal(summary.prediction.ply, game.us.at(-1)?.ply)
  assert.deepEqual(turns(summary).map(m => m.san), ['e5', 'Nc6', 'Bc5'])
  assert.equal(summary.loss?.move.ply, 2)
  assert.equal(summary.activity.bishop, 6)
  assert.equal(summary.time.seconds, 40)
  assert.deepEqual(heat([summary.activity], 'n', 'moves'), { c6: 1 })
})

test('timeline reconstruction preserves both colors, phase boundaries and unknown values', () => {
  for (const player of ['riley', 'alex']) {
    const game = replay({ ...raw, division: { middle: 2, end: 4 } }, player)!
    const expected = game.us.map(({ san, ply, remaining, spent, cp, phase }) => ({ san, ply, remaining, spent, cp, phase }))
    assert.deepEqual(turns(summarize(game)), expected)
  }
})
