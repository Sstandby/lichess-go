import { sacrifices } from './brilliance/analysis.ts'
import { type Game, type MoveLabel, type Phase, type Ply, isError } from './game.ts'
import { pieceActivity, style, tendencies } from './style.ts'
import { clockStats, loss, opponents } from './trends.ts'
import { mistakes, prediction } from './training.ts'

export type Turn = Pick<Ply, 'ply' | 'san' | 'phase' | 'remaining' | 'spent' | 'cp'>

type ClockPoint = [san: string, remaining: number | null, spent: number | null, cp: number | null]

function timeline(turns: Ply[]) {
  const points: ClockPoint[] = turns.map(m => [m.san, m.remaining ?? null, m.spent ?? null, m.cp ?? null])
  return {
    points: JSON.stringify(points),
    middle: turns.find(m => m.phase !== 'Opening')?.ply,
    end: turns.find(m => m.phase === 'Endgame')?.ply,
  }
}

export function turns(game: Summary): Turn[] {
  if (!game.timeline) return []
  const { points, middle, end } = game.timeline
  const values: ClockPoint[] = JSON.parse(points)
  return values.map(([san, remaining, spent, cp], i) => {
    const ply = i * 2 + (game.color === 'white' ? 1 : 2)
    return {
      san, ply, remaining: remaining ?? undefined, spent: spent ?? undefined, cp: cp ?? undefined,
      phase: ply >= (end ?? Infinity) ? 'Endgame' : ply >= (middle ?? Infinity) ? 'Middlegame' : 'Opening',
    }
  })
}

function assessedPhases(moves: Ply[]) {
  const phases = new Map<Phase, MoveLabel | undefined>()
  for (const move of moves) {
    if (move.cp == null && !move.judgment) continue
    if (!phases.has(move.phase)) phases.set(move.phase, undefined)
    if (!phases.get(move.phase) && isError(move)) phases.set(move.phase, { ply: move.ply, san: move.san })
  }
  return [...phases].map(([phase, error]) => ({ phase, error }))
}

function moveLabel(move?: Ply) {
  return move && { ply: move.ply, san: move.san }
}

// Keep full positions only for drills. A long archive can contain millions of plies.
export function summarize(game: Game) {
  const { moves, us, theirs, ...info } = game
  const row = style(game)
  const timed = us.some(m => m.remaining != null)
  const endings = us.filter(m => m.phase === 'Endgame' && m.drop != null)
  const lost = game.result === 'loss' ? loss(game) : undefined
  return {
    ...info, timed, phases: assessedPhases(us), style: row, traits: tendencies(game, row), activity: pieceActivity(game),
    time: clockStats(game), timeline: timed || game.analyzed ? timeline(us) : undefined,
    errors: us.filter(isError).length, blunders: us.filter(m => m.judgment === 'Blunder').length,
    endings: endings.length, precise: endings.filter(m => m.drop! <= 50).length,
    loss: lost && { reason: lost.reason, move: { ply: lost.move.ply, san: lost.move.san } },
    lastLead: info.ahead && info.result !== 'win' ? moveLabel(moves.findLast(m => (m.cp ?? 0) >= 300)) : undefined,
    levelEndgame: moveLabel(moves.findLast(m => m.phase === 'Endgame' && Math.abs(m.cp ?? Infinity) <= 50)),
    opponents: opponents.filter(([, , matches]) => matches(game)).map(([name]) => name),
    firstTwo: us.length >= 2 ? us[0].san + ' ' + us[1].san : undefined,
    line: moves.slice(0, 48).map(m => m.san),
    openingErrors: us.filter(m => m.ply <= 40 && isError(m)).map(m => m.ply),
    suggestions: moves.slice(0, 40).flatMap(m => m.best ? [{ ply: m.ply, best: m.best }] : []),
    sacrifices: sacrifices(game), mistakes: mistakes(game), prediction: prediction(game),
  }
}

export type Summary = ReturnType<typeof summarize>
