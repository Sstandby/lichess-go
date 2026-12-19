import { type Game, type Ply, isError } from './game.ts'
import { exchange, forcing, mean, pct, winRate } from './style.ts'

export function loss(g: Game) {
  const worst = (moves: Ply[]) => moves.filter(m => m.drop != null && m.drop > 0).sort((a, b) => b.drop! - a.drop!)[0]
  const last = g.moves.at(-1)!
  if (g.status === 'outoftime') return { reason: 'Flag fell', move: last }
  if (g.status === 'timeout') return { reason: 'Timeout / disconnect', move: last }
  const peak = g.moves.findLast(m => (m.cp ?? 0) >= 300)
  if (peak) {
    const after = g.us.filter(m => m.ply > peak.ply)
    return { reason: 'Winning advantage lost', move: worst(after) ?? peak }
  }
  const equal = g.moves.findLast(m => m.phase === 'Endgame' && Math.abs(m.cp ?? Infinity) <= 50)
  if (equal) return { reason: 'Equal endgame lost', move: worst(g.us.filter(m => m.ply > equal.ply)) ?? equal }
  const decisive = g.us.findLast(m => (m.cp ?? 0) <= -200 && (g.moves[m.ply - 2]?.cp ?? -Infinity) > -200)
  const critical = decisive ?? worst(g.us.filter(m => isError(m) || (m.drop ?? 0) >= 100))
  if (!critical) return { reason: 'No clear evaluation swing', move: last }
  return { reason: critical.phase, move: critical }
}

export function breakdown(games: Game[]) {
  const groups = new Map<string, { game: Game, move: Ply }[]>()
  for (const game of games.filter(g => g.result === 'loss')) {
    const { reason, move } = loss(game)
    const group = groups.get(reason) ?? []
    group.push({ game, move })
    groups.set(reason, group)
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length)
}

export const halfHour = 30 * 60 * 1000
function sessionStats(label: string, games: Game[], switches: Set<Game>, comparable: Set<Game>) {
  const evaluated = games.filter(g => g.analyzed)
  const moves = games.flatMap(g => g.us)
  return {
    label, games, wins: winRate(games), thinking: mean(moves.map(m => m.spent)),
    changes: pct(games.filter(g => switches.has(g)).length, games.filter(g => comparable.has(g)).length),
    mistakes: mean(evaluated.map(g => g.us.filter(isError).length)),
    evaluated: evaluated.length, timed: games.filter(g => g.us.some(m => m.spent != null)).length,
  }
}

// Form sessions before filtering opponents. Otherwise excluded games could
// turn a loss followed by a win into an apparent losing streak.
export function sessions(archive: Game[], sample: Game[]) {
  const selected = new Set(sample)
  const first: Game[] = [], rested: Game[] = [], won: Game[] = []
  const losses = [1, 2, 3, 5].map(n => ({ n, games: [] as Game[] }))
  const switches = new Set<Game>(), comparable = new Set<Game>()
  const previous = new Map<string, Game>()
  let streak = 0, last: Game | undefined
  const day = (g: Game) => new Date(g.start).toDateString()
  for (const g of [...archive].reverse()) {
    if (!g.start || !g.end) { last = undefined; streak = 0; previous.clear(); continue }
    const gap = last ? g.start - last.end : Infinity
    const prior = previous.get(g.color)
    if (prior && prior.us.length >= 2 && g.us.length >= 2) {
      comparable.add(g)
      if (prior.us.slice(0, 2).some((m, i) => m.san !== g.us[i].san)) switches.add(g)
    }
    previous.set(g.color, g)
    if (gap >= halfHour || gap < 0) streak = 0
    if (selected.has(g)) {
      if (!last || day(last) !== day(g)) first.push(g)
      if (last && gap >= halfHour) rested.push(g)
      if (gap >= 0 && gap < halfHour && last?.result === 'win') won.push(g)
      for (const row of losses) if (streak >= row.n) row.games.push(g)
    }
    streak = g.result === 'loss' ? streak + 1 : 0
    last = g
  }
  const row = (label: string, games: Game[]) => sessionStats(label, games, switches, comparable)
  return [
    row('All games', sample), row('First of day', first), row('After a win', won),
    ...losses.map(({ n, games }) => row(n === 1 ? 'After a loss' : `After ${n}+ losses`, games)),
    row('After 30m+ away', rested),
  ]
}

export function timeStats(games: Game[]) {
  const blunders: number[] = [], opening: number[] = [], ends: number[] = []
  let long = 0, snap = 0
  for (const g of games) {
    const spent = g.us.filter(m => m.spent != null)
    const total = spent.reduce((n, m) => n + m.spent!, 0)
    if (total) opening.push(spent.filter(m => m.phase === 'Opening').reduce((n, m) => n + m.spent!, 0) / total)
    const end = g.us.find(m => m.phase === 'Endgame' && m.remaining != null)
    if (end) ends.push(end.remaining!)
    for (const [index, m] of g.us.entries()) {
      if (g.initial && m.judgment === 'Blunder' && m.remaining != null) blunders.push(m.remaining / g.initial)
      const next = g.us[index + 1]?.spent
      if ((m.spent ?? 0) >= 40 && next != null) {
        long++
        if (next <= 1) snap++
      }
    }
  }
  return { blunders, opening, ends, long, snap }
}

export const opponents = [
  ['Aggressive', 'Checked in the first 15 moves', (g: Game) => g.theirs.some(m => m.ply <= 30 && m.check)],
  ['Positional', 'At most one forcing move in their first ten', (g: Game) => g.theirs.length >= 10 && g.theirs.slice(0, 10).filter(forcing).length <= 1],
  ['Defensive', 'Castled by move ten without giving an early check', (g: Game) => g.theirs.some(m => m.ply <= 20 && m.san.startsWith('O-O')) && !g.theirs.some(m => m.check && m.ply <= 20)],
  ['Tactical', 'Played a checking capture or a knight fork', (g: Game) => g.theirs.some(m => m.check && m.captured) || g.us.some(m => m.themes.includes('Knight fork'))],
  ['Early simplifiers', 'Traded queens within 15 moves', (g: Game) => g.moves.some(m => m.ply <= 30 && m.piece === 'q' && m.captured === 'q' && exchange(g, m))],
  ['Endgame players', 'Played at least ten endgame moves', (g: Game) => g.theirs.filter(m => m.phase === 'Endgame').length >= 10],
] as const

export function progress(games: Game[]) {
  const analyzed = games.filter(g => g.analyzed)
  const advantages = games.filter(g => g.ahead)
  const deficits = games.filter(g => g.behind)
  const endings = games.flatMap(g => g.us.filter(m => m.phase === 'Endgame' && m.drop != null))
  return [
    { name: 'Blunders per analyzed game', n: analyzed.length, value: mean(analyzed.map(g => g.us.filter(m => m.judgment === 'Blunder').length)), lower: true },
    { name: 'Winning positions converted', n: advantages.length, value: winRate(advantages) },
    { name: 'Losses on time', n: games.length, value: pct(games.filter(g => g.status === 'outoftime' && g.result === 'loss').length, games.length), lower: true },
    { name: 'Endgame moves within 0.50', n: endings.length, value: pct(endings.filter(m => m.drop! <= 50).length, endings.length) },
    { name: 'Losing positions saved', n: deficits.length, value: pct(deficits.filter(g => g.result !== 'loss').length, deficits.length) },
  ]
}
