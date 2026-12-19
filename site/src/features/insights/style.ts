import { type Game, type Ply, type Piece, pieces } from './game.ts'

export const pct = (n: number, d: number) => d ? Math.round(100 * n / d) : undefined
export const rate = (value?: number) => value == null ? '—' : value + '%'
export const winRate = (games: Game[]) => pct(games.filter(g => g.result === 'win').length, games.length)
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
export function profile(games: Game[]) {
  const rows = games.map(style)
  const keys = Object.keys(rows[0]) as (keyof Style)[]
  return Object.fromEntries(keys.map(k => [k, +mean(rows.map(r => r[k]))!.toFixed(4)])) as Style
}

export function similarity(a: Style, b: Style) {
  const keys = Object.keys(a) as (keyof Style)[]
  const distances = keys.map(k => Math.abs(a[k] - b[k]))
  return Math.round(100 * (1 - mean(distances)!))
}

export function dna(games: Game[]) {
  const ahead = games.filter(g => g.ahead)
  const behind = games.filter(g => g.behind)
  const timed = games.filter(g => g.us.some(m => m.remaining != null))
  const defended = games.filter(g => g.moves.some(m => (m.cp ?? 0) <= -100))
  const saved = (sample: Game[]) => sample.filter(g => g.result !== 'loss').length
  const early = games.filter(g => g.us.length >= 6)
  const attacked = early.filter(g => g.us.some(m => m.ply <= 30 && m.check))
  const uncommon = early.filter(g => {
    const m = g.us[0]
    return !['e4', 'd4', 'Nf3', 'c4', 'e5', 'd5', 'Nf6', 'c5', 'e6', 'c6', 'g6'].includes(m.san)
      || g.us.some(m => investment(g, m) || m.san.startsWith('O-O-O'))
  })
  const traits = [
    ['Aggression', attacked.length, early.length, 'Gave check within 15 moves. Games shorter than six personal moves are excluded.'],
    ['Defense', saved(defended), defended.length, 'Won or drew after falling at least one pawn behind in the evaluation.'],
    ['Creativity', uncommon.length, early.length, 'An uncommon first move, long castling or a candidate material offer. A proxy for unusual choices in games of six moves or more.'],
    ['Conversion', ahead.filter(g => g.result === 'win').length, ahead.length, 'Won after reaching +3.00 or a forced mate.'],
    ['Clock care', timed.filter(g => !(g.status === 'outoftime' && g.result === 'loss') && !g.us.some(m => m.remaining != null && m.remaining < .1 * (g.initial ?? 0))).length, timed.length, 'Avoided flagging and kept at least 10% of the starting clock after every recorded turn.'],
    ['Resilience', saved(behind), behind.length, 'Won or drew after falling to −3.00 or facing a forced mate.'],
  ] as const
  const fast = games.flatMap(g => g.us.filter(m => m.spent != null && (m.remaining ?? 0) > .5 * (g.initial ?? Infinity)))
  const offers = games.filter(g => g.us.some(m => investment(g, m))).length
  const closed = early.filter(g => g.us.length >= 10 && !openingMoves(g).some(m => m.captured)).length
  const tactical = games.filter(g => g.us.some(m => m.check && m.captured) && g.result === 'win').length
  const roles = [
    { name: 'The Gambler', n: offers, d: games.length, threshold: .08, rule: 'gave up at least two points of material on a square and followed up with check' },
    { name: 'The Survivor', n: saved(behind), d: behind.length, threshold: .25, rule: 'saved a game after falling to −3.00 or worse' },
    { name: 'The Speedrunner', n: fast.filter(m => m.spent! <= 1).length, d: fast.length, threshold: .5, rule: 'used at most a second with over half the initial clock left' },
    { name: 'The Architect', n: closed, d: early.length, threshold: .2, rule: 'played ten moves without a capture' },
    { name: 'The Fortress', n: saved(defended), d: defended.length, threshold: .45, rule: 'held a draw or won from −1.00 or worse' },
    { name: 'The Assassin', n: tactical, d: games.length, threshold: .28, rule: 'won a game with a checking capture' },
  ]
  const role = roles.filter(r => r.d >= 5 && r.n >= 2 && r.n / r.d >= r.threshold)
    .sort((a, b) => b.n / b.d / b.threshold - a.n / a.d / a.threshold)[0]
  return { role, traits: traits.map(([name, n, d, rule]) => ({ name, n, d, rule, score: pct(n, d) })) }
}

export function heat(games: Game[], piece: Piece, mode: 'moves' | 'lost' | 'last') {
  const counts: Record<string, number> = {}
  for (const g of games) {
    const squares = mode === 'lost' ? g.theirs.filter(m => m.captured === piece).map(m => m.capturedOn!)
      : g.us.filter(m => m.piece === piece).map(m => m.to)
    for (const square of mode === 'last' ? squares.slice(-1) : squares) counts[square] = (counts[square] ?? 0) + 1
  }
  return counts
}

export function habits(games: Game[]) {
  const bishop = games.map(g => g.us.find(m => m.piece === 'b')).filter(m => m != null)
  const castled = games.map(g => g.us.find(castles)).filter(m => m != null)
  const attacks = games.flatMap(g => g.us.filter(m => forcing(m) && !'de'.includes(m.to[0])))
  const kingside = attacks.filter(m => 'fgh'.includes(m.to[0])).length
  const trades = games.flatMap(g => g.us.filter(m => exchange(g, m)))
  const ranking = (Object.keys(pieces) as Piece[]).map(p => ({ piece: pieces[p], n: trades.filter(m => m.piece === p).length })).sort((a, b) => b.n - a.n)
  return { bishop, castled, attacks, kingside, ranking, queens: games.reduce((n, g) => n + openingMoves(g).filter(m => m.piece === 'q').length, 0) }
}
