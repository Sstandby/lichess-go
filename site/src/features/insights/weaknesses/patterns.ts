import { keyOf, type Reviews } from '../brilliance/analysis.ts'
import { gap, type MoveLabel } from '../game.ts'
import type { Summary } from '../summary.ts'
import { opponents } from '../trends.ts'
import { results, underperforms } from './openings.ts'

type Entry = { game: Summary, move?: MoveLabel }

export interface Pattern {
  name: string
  entries: Entry[]
  total: number
  context: string
  advice: string
}

const actions: Record<string, string> = {
  'Knight fork': 'Before committing, look for a knight check that attacks a second piece.',
  'Loose piece': 'Check which pieces lose their last defender when you move.',
  'Back-rank mate': 'Check the flight squares around your king before trading a defender.',
  'Discovered attack': 'Trace the lines behind pieces that can move with tempo.',
  'Pin': 'Check whether a pinned piece is actually free to defend its target.',
  'Passed pawn': 'Look for a blockade before the pawn reaches the sixth rank.',
  'f2 / f7 sacrifice': 'Count attackers and defenders on the pawn beside your king.',
  'Overload': 'Check whether one piece has two defensive duties.',
  'Deflection': 'Look for forcing moves that draw a defender away.',
}

export function recurring(games: Summary[], reviews: Reviews) {
  const rows: Pattern[] = []
  const add = (name: string, entries: Entry[], total: number, context: string, advice: string) => {
    if (entries.length >= 2) rows.push({ name, entries, total, context, advice })
  }

  const leads = games.filter(g => g.ahead)
  add('Missed wins', leads.filter(g => g.result !== 'win').map(game => ({ game, move: game.lastLead })),
    leads.length, 'games with a +3.00 advantage or forced mate ended in a draw or loss',
    'Replay the last winning position and compare forcing moves before exchanging pieces.')
  const level = games.filter(g => g.levelEndgame)
  add('Lost equal endgames', level.filter(g => g.result === 'loss').map(game => ({ game, move: game.levelEndgame })),
    level.length, 'games with an endgame evaluation within half a pawn ended in a loss',
    'From the last level position, identify the opponent’s threat before pushing a pawn.')
  const clock = games.filter(g => g.timed || g.initial != null || g.status === 'outoftime')
  add('Lost on time', clock.filter(g => g.status === 'outoftime' && g.result === 'loss').map(game => ({ game, move: game.loss?.move })),
    clock.length, 'timed games ended with your flag falling',
    'Find the first long think that left you short of time. Set a clock target for that move.')
  const timeTrouble = games.filter(g => g.timed && g.analyzed && g.initial)
  add('Blunders in time trouble', timeTrouble.filter(g => g.time.rushed).map(game => ({ game, move: game.time.rushed })),
    timeTrouble.length, 'analyzed games with clocks had a blunder below 10% of your starting time',
    'Review the moves just before time trouble. Look for a simpler continuation while you still have time.')
  add('Blunders with time left', timeTrouble.filter(g => g.time.unhurried).map(game => ({ game, move: game.time.unhurried })),
    timeTrouble.length, 'analyzed games with clocks had a blunder with over half your starting time left',
    'Use a few extra seconds to check what your opponent can capture after your intended move.')

  const phases = [
    ['Opening', 'Check the first move where your development fell behind. Try the position again without the engine.'],
    ['Middlegame', 'Before choosing a plan, list the opponent’s checks, captures and direct threats.'],
    ['Endgame', 'Replay the position from both sides. Compare king activity and pawn races.'],
  ] as const
  for (const [phase, advice] of phases) {
    let total = 0
    const entries: Entry[] = []
    for (const game of games) {
      const assessment = game.phases.find(p => p.phase === phase)
      if (!assessment) continue
      total++
      if (assessment.error) entries.push({ game, move: assessment.error })
    }
    add(phase + ' errors', entries, total, `games with ${phase.toLowerCase()} analysis had a mistake or blunder in that phase`, advice)
  }

  const tactics = new Map<string, Entry[]>()
  const blunders: Entry[] = []
  let tagged = 0, checked = 0
  for (const game of games) {
    const seen = new Set<string>()
    for (const mistake of game.mistakes) {
      for (const name of mistake.themes) {
        if (seen.has(name)) continue
        seen.add(name)
        const entries = tactics.get(name) ?? []
        entries.push({ game, move: { ply: mistake.ply, san: mistake.move } })
        tactics.set(name, entries)
      }
    }
    if (game.mistakes.length) tagged++
    let reviewed = false
    for (const move of game.sacrifices) {
      const review = reviews.get(keyOf(move))
      if (!review) continue
      reviewed = true
      if (review.outcome === 'blunder') {
        blunders.push({ game, move })
        break
      }
    }
    if (reviewed) checked++
  }
  add('Costly sacrifices', blunders, checked, 'games with checked sacrifices had at least one sacrifice marked ??',
    'Use Brilliant moves to replay the best defense before trying another sacrifice.')
  for (const [name, entries] of tactics)
    add(name, entries, tagged, 'games with recorded mistakes or back-rank mates featured this reply', actions[name])

  return rows.sort((a, b) => b.entries.length - a.entries.length)
}

export function difficultMatchups(games: Summary[]) {
  const baseline = results(games).score
  const rows: (ReturnType<typeof results> & { name: string, description: string, games: Summary[] })[] = []
  function compare(name: string, description: string, sample: Summary[]) {
    if (sample.length === games.length) return
    const record = results(sample)
    if (!underperforms(record, baseline)) return
    rows.push({ name, description, games: sample, ...record })
  }
  for (const [name, description] of opponents)
    compare(name, description, games.filter(g => g.opponents.includes(name)))
  compare('Lower rated', 'Opponent more than 100 points below you', games.filter(g => (gap(g) ?? 0) < -100))
  compare('Similar rating', 'Opponent within 100 rating points', games.filter(g => Math.abs(gap(g) ?? Infinity) <= 100))
  compare('Higher rated', 'Opponent more than 100 points above you', games.filter(g => (gap(g) ?? 0) > 100))
  for (const speed of new Set(games.map(g => g.speed)))
    compare(speed === 'ultraBullet' ? 'UltraBullet' : speed[0].toUpperCase() + speed.slice(1), 'Time control', games.filter(g => g.speed === speed))
  return { baseline, rows: rows.sort((a, b) => a.score - b.score || b.losses - a.losses) }
}
