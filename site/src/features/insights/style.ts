import { brilliantGames, talGoal, type Reviews } from './brilliance/analysis.ts'
import type { Summary } from './summary.ts'
import { type Game, type GameInfo, type Ply, type Piece, pieces } from './game.ts'

export const pct = (n: number, d: number) => d ? Math.round(100 * n / d) : undefined
export const rate = (value?: number) => value == null ? '—' : value + '%'
export const winRate = (games: GameInfo[]) => pct(games.filter(g => g.result === 'win').length, games.length)
export const mean = (values: (number | undefined)[]) => {
  const valid = values.filter(v => v != null)
  if (valid.length) return valid.reduce((sum, v) => sum + v, 0) / valid.length
}

const values = { p: 1, b: 3, n: 3, r: 5, q: 9, k: 0 }
export const castles = (m: Ply) => m.san.startsWith('O-O')
export const exchange = (g: Game, m: Ply) => m.captured && g.moves[m.ply]?.to === m.to && g.moves[m.ply].captured === m.piece
export const forcing = (m: Ply) => m.check || !!m.captured
export const openingMoves = (g: Game) => g.us.filter(m => m.ply <= 20)

export function investment(g: Game, m: Ply) {
  const reply = g.moves[m.ply]
  if (!reply?.captured || reply.captured === 'p' || reply.to !== m.to) return false
  const next = g.moves[m.ply + 1]
  return !!next?.check && values[reply.captured] - values[m.captured ?? 'k'] - values[next.captured ?? 'k'] >= 2
}

export function style(g: Game) {
  const first = g.us[0]
  const castle = g.us.find(castles)
  const opening = openingMoves(g)
  return {
    'King pawn': Number(first.piece === 'p' && first.to[0] === 'e'),
    'Queen pawn': Number(first.piece === 'p' && first.to[0] === 'd'),
    'Short castle': Number(castle != null && !castle.san.startsWith('O-O-O')),
    'Long castle': Number(castle?.san.startsWith('O-O-O') ?? false),
    'Early queen': Number(opening.some(m => m.piece === 'q')),
    'Flank pawns': Number(opening.some(m => m.piece === 'p' && 'abgh'.includes(m.to[0]))),
    'Early trades': Number(opening.some(m => exchange(g, m) && m.captured !== 'p')),
    'Quiet center': Number(opening.length >= 10 && !opening.some(m => m.captured)),
    'Material offers': Number(g.us.some(m => investment(g, m))),
    'Checks': g.us.filter(m => m.check).length / g.us.length,
    'Captures': g.us.filter(m => m.captured).length / g.us.length,
  }
}

export type Style = ReturnType<typeof style>
export function profile(rows: Style[]) {
  const keys = Object.keys(rows[0]) as (keyof Style)[]
  return Object.fromEntries(keys.map(k => [k, +mean(rows.map(r => r[k]))!.toFixed(4)])) as Style
}

export function similarity(a: Style, b: Style) {
  const keys = Object.keys(a) as (keyof Style)[]
  const distances = keys.map(k => Math.abs(a[k] - b[k]))
  return Math.round(100 * (1 - mean(distances)!))
}

export function tendencies(g: Game, row: Style) {
  const fast = g.us.filter(m => m.spent != null && (m.remaining ?? 0) > .5 * (g.initial ?? Infinity))
  return {
    defended: g.moves.some(m => (m.cp ?? 0) <= -100),
    early: g.us.length >= 6,
    attacked: g.us.some(m => m.ply <= 30 && m.check),
    uncommon: !['e4', 'd4', 'Nf3', 'c4', 'e5', 'd5', 'Nf6', 'c5', 'e6', 'c6', 'g6'].includes(g.us[0].san)
      || !!row['Material offers'] || !!row['Long castle'],
    low: g.us.some(m => m.remaining != null && m.remaining < .1 * (g.initial ?? 0)),
    fast: fast.length,
    instant: fast.filter(m => m.spent! <= 1).length,
    tactical: g.us.some(m => m.check && m.captured),
  }
}

export function dna(games: Summary[], reviews?: Reviews) {
  const ahead = games.filter(g => g.ahead)
  const behind = games.filter(g => g.behind)
  const timed = games.filter(g => g.timed)
  const defended = games.filter(g => g.traits.defended)
  const saved = (sample: Summary[]) => sample.filter(g => g.result !== 'loss').length
  const early = games.filter(g => g.traits.early)
  const attacked = early.filter(g => g.traits.attacked)
  const uncommon = early.filter(g => g.traits.uncommon)
  const traits = [
    ['Aggression', attacked.length, early.length, 'Gave check within 15 moves. Games shorter than six personal moves are excluded.'],
    ['Defense', saved(defended), defended.length, 'Won or drew after falling at least one pawn behind in the evaluation.'],
    ['Creativity', uncommon.length, early.length, 'An uncommon first move, long castling or a candidate material offer. A proxy for unusual choices in games of six moves or more.'],
    ['Conversion', ahead.filter(g => g.result === 'win').length, ahead.length, 'Won after reaching +3.00 or a forced mate.'],
    ['Clock care', timed.filter(g => !(g.status === 'outoftime' && g.result === 'loss') && !g.traits.low).length, timed.length, 'Avoided flagging and kept at least 10% of the starting clock after every recorded turn.'],
    ['Resilience', saved(behind), behind.length, 'Won or drew after falling to −3.00 or facing a forced mate.'],
  ] as const
  const fast = games.reduce((n, g) => n + g.traits.fast, 0)
  const instant = games.reduce((n, g) => n + g.traits.instant, 0)
  const offers = games.filter(g => g.style['Material offers']).length
  const closed = early.filter(g => g.style['Quiet center']).length
  const tactical = games.filter(g => g.traits.tactical && g.result === 'win').length
  const brilliant = reviews ? brilliantGames(games, reviews) : 0
  const patterns = [
    { name: 'Sons of Tal', n: brilliant, d: games.length, threshold: 1, rule: 'found a brilliant sacrifice' },
    { name: 'The Gambler', n: offers, d: games.length, threshold: 8, rule: 'gave up at least two points of material on a square and followed up with check' },
    { name: 'The Survivor', n: saved(behind), d: behind.length, threshold: 25, rule: 'saved a game after falling to −3.00 or worse' },
    { name: 'The Speedrunner', n: instant, d: fast, threshold: 50, rule: 'used at most a second with over half the initial clock left' },
    { name: 'The Architect', n: closed, d: early.length, threshold: 20, rule: 'played ten moves without a capture' },
    { name: 'The Fortress', n: saved(defended), d: defended.length, threshold: 45, rule: 'held a draw or won from −1.00 or worse' },
    { name: 'The Assassin', n: tactical, d: games.length, threshold: 28, rule: 'won a game with a checking capture' },
  ] as const
  const roles = patterns.map(pattern => {
    const { name, n, d, threshold } = pattern
    const goal = name === 'Sons of Tal' ? talGoal(d) : Math.max(2, Math.ceil(d * threshold / 100))
    const eligible = name === 'Sons of Tal' || d >= 5
    return { ...pattern, goal, eligible, earned: eligible && n >= goal }
  })
  const tal = roles[0]
  const role = tal.earned ? tal : roles.filter(r => r.earned)
    .sort((a, b) => b.n / b.d / b.threshold - a.n / a.d / a.threshold)[0]
  return { role, roles, traits: traits.map(([name, n, d, rule]) => ({ name, n, d, rule, score: pct(n, d) })) }
}

export function pieceActivity(g: Game) {
  const attacks = g.us.filter(m => forcing(m) && !'de'.includes(m.to[0]))
  return {
    destinations: g.us.map(m => m.piece + m.to).join(''),
    lost: g.theirs.filter(m => m.captured).map(m => m.captured! + m.capturedOn!).join(''),
    bishop: g.us.find(m => m.piece === 'b')?.ply,
    castled: g.us.find(castles)?.ply,
    attacks: attacks.length,
    kingside: attacks.filter(m => 'fgh'.includes(m.to[0])).length,
    trades: g.us.filter(m => exchange(g, m)).map(m => m.piece).join(''),
    queens: openingMoves(g).filter(m => m.piece === 'q').length,
  }
}

export function heat(games: ReturnType<typeof pieceActivity>[], piece: Piece, mode: 'moves' | 'lost' | 'last') {
  const counts: Record<string, number> = {}
  for (const g of games) {
    const events = mode === 'lost' ? g.lost : g.destinations
    // Each event is a piece symbol and a two-character square.
    for (let i = events.length - 3; i >= 0; i -= 3) {
      if (events[i] !== piece) continue
      const square = events.slice(i + 1, i + 3)
      counts[square] = (counts[square] ?? 0) + 1
      if (mode === 'last') break
    }
  }
  return counts
}

export function habits(games: Summary[]) {
  const bishop: number[] = [], castled: number[] = []
  const trades = { p: 0, b: 0, n: 0, r: 0, q: 0, k: 0 }
  let attacks = 0, kingside = 0, queens = 0, short = 0
  for (const { activity, style } of games) {
    if (activity.bishop) bishop.push(Math.ceil(activity.bishop / 2))
    if (activity.castled) castled.push(Math.ceil(activity.castled / 2))
    attacks += activity.attacks
    kingside += activity.kingside
    queens += activity.queens
    short += style['Short castle']
    for (const p of activity.trades) trades[p as Piece]++
  }
  const ranking = (Object.keys(pieces) as Piece[]).map(p => ({ piece: pieces[p], n: trades[p] })).sort((a, b) => b.n - a.n)
  return { bishop, castled, short, attacks, kingside, ranking, queens }
}
