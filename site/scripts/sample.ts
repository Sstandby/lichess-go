import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { ExportGame } from '../src/features/insights/game.ts'

const records: ExportGame[] = readFileSync(0, 'utf8').trim().split('\n').map(line => JSON.parse(line))
const games = records.map(({ id, variant, speed, status, createdAt, lastMoveAt, players, winner, moves, clocks, clock, analysis, division, opening }) => {
  const player = ({ user, rating, berserk }: typeof players.white) => ({ user: user && { id: user.id, name: user.name }, rating, berserk })
  return {
    id, variant, speed, status, createdAt, lastMoveAt, players: { white: player(players.white), black: player(players.black) },
    winner, moves, clocks, clock, division, opening,
    analysis: analysis?.map(({ eval: cp, mate, best, judgment }) => ({ eval: cp, mate, best, judgment: judgment && { name: judgment.name } })),
  }
})
if (games.length !== 200 || games.some(g => g.speed !== 'blitz' || !Object.values(g.players).some(p => p.user?.id === 'thibault')))
  throw new Error('Expected 200 blitz games by thibault')
writeFileSync('src/features/insights/thibault.json.gz', gzipSync(JSON.stringify(games), { level: 9 }))
