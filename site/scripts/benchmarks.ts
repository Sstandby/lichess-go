import { createInterface } from 'node:readline'
import { writeFileSync } from 'node:fs'
import { replay, pieces, type Game, type Side, type Piece } from '../src/features/insights/game.ts'
import { heat, pieceActivity, profile, style } from '../src/features/insights/style.ts'

const names = new Set(['Carlsen, Magnus', 'Caruana, Fabiano', 'Ju, Wenjun', 'Nakamura, Hikaru',
  'Nepomniachtchi, Ian', 'Firouzja, Alireza', 'Lagno, Kateryna', 'Giri, Anish', 'Aronian, Levon', 'Kosteniuk, Alexandra'])
const cohorts = new Map<string, Game[]>()
const seen = new Set<string>()
const masters = process.argv[2] === 'masters'
const tags: Record<string, string> = {}

function include(side: Side, score: string) {
  const field = side === 'white' ? 'White' : 'Black'
  const name = tags[field]
  const speed = tags.Event.match(/\b(UltraBullet|Bullet|Rapid|Blitz|Classical)\b/)?.[1]
  if (!speed || tags.FEN || !name || tags.Result === '*') return
  const rating = Number(tags[field + 'Elo'])
  if (masters ? !names.has(name) || !tags.Event.includes('World') || !tags.Event.includes('2024') ||
    !tags.Event.includes('Championship') || tags[field + 'Title'] !== 'GM' : !(rating >= 1950 && rating <= 2050)) return
  const key = masters ? name : speed === 'UltraBullet' ? 'ultraBullet' : speed.toLowerCase()
  const games = cohorts.get(key) ?? []
  const id = key + '/' + (masters ? tags.GameURL : name)
  if (seen.has(id) || games.length >= 250) return
  const moves = score.replace(/\{[^}]*\}/g, '').replace(/\d+\.+|\$\d+|[?!]/g, '').replace(/(1-0|0-1|1\/2-1\/2)$/, '').trim()
  if (!moves || moves.includes('(')) return
  try {
    const game = replay({
      id: 'sample', speed, status: 'draw', variant: 'standard', createdAt: 0, lastMoveAt: 0, moves,
      players: { white: { user: { id: tags.White } }, black: { user: { id: tags.Black } } },
    }, name)
    if (!game || game.us.length < 5) return
    seen.add(id)
    games.push(game)
    cohorts.set(key, games)
  } catch {
    // Broadcast scores occasionally end in an incomplete SAN token.
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  const tag = line.match(/^\[(\w+) "(.*)"\]$/)
  if (tag) {
    if (tag[1] === 'Event') for (const key in tags) delete tags[key]
    tags[tag[1]] = tag[2]
  } else if (line.startsWith('1.')) {
    include('white', line)
    include('black', line)
  }
}

const output = [...cohorts].map(([key, games]) => {
  console.log(key, games.length)
  if (masters) return { name: key.split(', ').reverse().join(' '), games: games.length, style: profile(games.map(style)) }
  return { speed: key, games: games.length, maps: Object.fromEntries((Object.keys(pieces) as Piece[]).map(piece =>
    [piece, heat(games.map(pieceActivity), piece, 'moves')])) }
})
if (!output.length) throw new Error('No reference games')
writeFileSync(`src/features/insights/${masters ? 'masters' : 'peers'}.json`, JSON.stringify(output) + '\n')
