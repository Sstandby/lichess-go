import type { Summary } from './summary.ts'
import { type Game, type MoveLabel, type Ply, isError } from './game.ts'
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

export function breakdown(games: Summary[]) {
  const groups = new Map<string, { game: Summary, move: MoveLabel }[]>()
  for (const game of games.filter(g => g.result === 'loss')) {
    const { reason, move } = game.loss!
    const group = groups.get(reason) ?? []
    group.push({ game, move })
    groups.set(reason, group)
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length)
}

export const halfHour = 30 * 60 * 1000
function sessionStats(label: string, games: Summary[], switches: Set<Summary>, comparable: Set<Summary>) {
  const evaluated = games.filter(g => g.analyzed)
  const turns = games.reduce((n, g) => n + g.time.turns, 0)
  const seconds = games.reduce((n, g) => n + g.time.seconds, 0)
  return {
    label, games, wins: winRate(games), thinking: turns ? seconds / turns : undefined,
    changes: pct(games.filter(g => switches.has(g)).length, games.filter(g => comparable.has(g)).length),
    mistakes: mean(evaluated.map(g => g.errors)),
    evaluated: evaluated.length, timed: games.filter(g => g.time.turns).length,
  }
}

// Form sessions before filtering opponents. Otherwise excluded games could
// turn a loss followed by a win into an apparent losing streak.
export function sessions(archive: Summary[], sample: Summary[]) {
  const selected = new Set(sample)
  const first: Summary[] = [], rested: Summary[] = [], won: Summary[] = []
  const losses = [1, 2, 3, 5].map(n => ({ n, games: [] as Summary[] }))
  const switches = new Set<Summary>(), comparable = new Set<Summary>()
  const previous = new Map<string, Summary>()
  let streak = 0, last: Summary | undefined
  const day = (g: Summary) => new Date(g.start).toDateString()
  for (const g of [...archive].reverse()) {
    if (!g.start || !g.end) { last = undefined; streak = 0; previous.clear(); continue }
    const gap = last ? g.start - last.end : Infinity
    const prior = previous.get(g.color)
    if (prior?.firstTwo && g.firstTwo) {
      comparable.add(g)
      if (prior.firstTwo !== g.firstTwo) switches.add(g)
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
  const row = (label: string, games: Summary[]) => sessionStats(label, games, switches, comparable)
  return [
    row('All games', sample), row('First of day', first), row('After a win', won),
    ...losses.map(({ n, games }) => row(n === 1 ? 'After a loss' : `After ${n}+ losses`, games)),
    row('After 30m+ away', rested),
  ]
}

export function clockStats(g: Game) {
  const spent = g.us.filter(m => m.spent != null)
  const seconds = spent.reduce((n, m) => n + m.spent!, 0)
  const opening = spent.filter(m => m.phase === 'Opening').reduce((n, m) => n + m.spent!, 0)
  const end = g.us.find(m => m.phase === 'Endgame' && m.remaining != null)
  const blunders: number[] = []
  let rushed: MoveLabel | undefined, unhurried: MoveLabel | undefined
  let long = 0, snap = 0
  for (const [index, m] of g.us.entries()) {
    if (g.initial && m.judgment === 'Blunder' && m.remaining != null) {
      const fraction = m.remaining / g.initial
      blunders.push(fraction)
      if (fraction < .1) rushed ??= { ply: m.ply, san: m.san }
      if (fraction > .5) unhurried ??= { ply: m.ply, san: m.san }
    }
    const next = g.us[index + 1]?.spent
    if ((m.spent ?? 0) >= 40 && next != null) {
      long++
      if (next <= 1) snap++
    }
  }
  return {
    turns: spent.length, seconds, opening: seconds ? opening / seconds : undefined,
    end: end?.remaining, blunders, rushed, unhurried, long, snap,
  }
}

export function timeStats(games: Summary[]) {
  const blunders: number[] = [], opening: number[] = [], ends: number[] = []
  let long = 0, snap = 0
  for (const { time } of games) {
    if (time.opening != null) opening.push(time.opening)
    if (time.end != null) ends.push(time.end)
    blunders.push(...time.blunders)
    long += time.long
    snap += time.snap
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

export function progress(games: Summary[]) {
  const analyzed = games.filter(g => g.analyzed)
  const advantages = games.filter(g => g.ahead)
  const deficits = games.filter(g => g.behind)
  const endings = games.reduce((n, g) => n + g.endings, 0)
  const precise = games.reduce((n, g) => n + g.precise, 0)
  return [
    { name: 'Blunders per analyzed game', n: analyzed.length, value: mean(analyzed.map(g => g.blunders)), lower: true },
    { name: 'Winning positions converted', n: advantages.length, value: winRate(advantages) },
    { name: 'Losses on time', n: games.length, value: pct(games.filter(g => g.status === 'outoftime' && g.result === 'loss').length, games.length), lower: true },
    { name: 'Endgame moves within 0.50', n: endings, value: pct(precise, endings) },
    { name: 'Losing positions saved', n: deficits.length, value: pct(deficits.filter(g => g.result !== 'loss').length, deficits.length) },
  ]
}
