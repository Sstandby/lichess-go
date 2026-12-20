import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { threats } from './threats.ts'

export type Side = 'white' | 'black'
export type Outcome = 'win' | 'loss' | 'draw'
export type Phase = 'Opening' | 'Middlegame' | 'Endgame'
export type Piece = PieceSymbol
export const pieces = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }
export const speeds = ['blitz', 'rapid', 'bullet', 'classical', 'ultraBullet', 'correspondence']

interface Player {
  user?: { id: string, name?: string }
  rating?: number
  berserk?: boolean
}

interface Evaluation {
  eval?: number
  mate?: number
  best?: string
  judgment?: { name?: string }
}

export interface ExportGame {
  id: string
  speed: string
  variant: string
  status: string
  winner?: Side
  createdAt: number
  lastMoveAt: number
  players: Record<Side, Player>
  moves: string
  opening?: { name: string, ply: number, eco: string }
  clock?: { initial: number, increment: number }
  clocks?: number[]
  analysis?: Evaluation[]
  division?: { middle?: number, end?: number }
}

export interface Ply {
  san: string
  uci: string
  fen: string
  ply: number
  own: boolean
  piece: Piece
  to: Square
  captured?: Piece
  capturedOn?: Square
  check: boolean
  phase: Phase
  cp?: number
  drop?: number
  best?: string
  judgment?: string
  remaining?: number
  spent?: number
  themes: string[]
}

export interface GameInfo {
  id: string
  color: Side
  result: Outcome
  status: string
  speed: string
  start: number
  end: number
  rating?: number
  opponent: string
  opponentRating?: number
  initial?: number
  opening?: ExportGame['opening']
  analyzed: boolean
  ahead: boolean
  behind: boolean
}

export interface Game extends GameInfo {
  moves: Ply[]
  us: Ply[]
  theirs: Ply[]
}

export type MoveLabel = Pick<Ply, 'ply' | 'san'>

function evaluation(entry: Evaluation | undefined, sign: number) {
  if (entry?.mate != null) return Math.sign(entry.mate) * sign * 10000
  return entry?.eval == null ? undefined : entry.eval * sign
}

export function replay(raw: ExportGame, player: string): Game | undefined {
  const color = (['white', 'black'] as const).find(c => raw.players[c].user?.id.toLowerCase() === player.toLowerCase())
  if (!color || raw.variant !== 'standard' || !raw.moves || !/^[a-zA-Z0-9_-]+$/.test(raw.id)) return
  const me = raw.players[color]
  const opponent = raw.players[color === 'white' ? 'black' : 'white']
  const sign = color === 'white' ? 1 : -1
  const chess = new Chess()
  const moves: Ply[] = []
  const tokens = raw.moves.trim().split(/\s+/)
  const initial = me.berserk ? raw.clocks?.[color === 'white' ? 0 : 1] : undefined
  for (const [i, token] of tokens.entries()) {
    const entry = raw.analysis?.[i]
    const m = chess.move(token, { strict: true })
    if (m.san === '--') return
    const own = m.color === color[0]
    const cp = evaluation(entry, sign)
    const prev = moves[i - 1]?.cp
    const clock = raw.clocks?.[i]
    const last = raw.clocks?.[i - 2]
    const increment = raw.players[m.color === 'w' ? 'white' : 'black'].berserk ? 0 : raw.clock?.increment
    const phase = i >= (raw.division?.end ?? Infinity) ? 'Endgame'
      : i < (raw.division?.middle ?? 20) ? 'Opening' : 'Middlegame'
    moves.push({
      san: m.san, uci: m.lan, fen: m.before, ply: i + 1, own, phase, cp,
      piece: m.piece, to: m.to, captured: m.captured, check: /[+#]$/.test(m.san),
      capturedOn: m.isEnPassant() ? (m.to[0] + m.from[1]) as Square : m.captured && m.to,
      best: entry?.best, judgment: entry?.judgment?.name,
      drop: cp == null || prev == null ? undefined : (prev - cp) * (own ? 1 : -1),
      remaining: clock == null ? undefined : clock / 100,
      spent: clock == null || last == null || increment == null ? undefined : Math.max(0, (last - clock) / 100 + increment),
      themes: [],
    })
  }
  const us = moves.filter(m => m.own)
  if (!us.length) return
  for (const m of us) {
    if (isError(m) || moves[m.ply]?.san.endsWith('#')) m.themes = threats(moves, m.ply)
  }
  return {
    id: raw.id, color, speed: raw.speed, status: raw.status,
    start: raw.createdAt, end: raw.lastMoveAt, rating: me.rating,
    result: !raw.winner ? 'draw' : raw.winner === color ? 'win' : 'loss',
    opponent: opponent.user?.name || opponent.user?.id || 'Anonymous', opponentRating: opponent.rating,
    initial: initial == null ? raw.clock?.initial : initial / 100,
    opening: raw.opening, moves, us, theirs: moves.filter(m => !m.own),
    analyzed: us.some(m => m.cp != null || m.judgment),
    ahead: moves.some(m => (m.cp ?? 0) >= 300),
    behind: moves.some(m => (m.cp ?? 0) <= -300),
  }
}

export function isError(m: Ply) {
  return m.judgment === 'Mistake' || m.judgment === 'Blunder' || (!m.judgment && (m.drop ?? 0) >= 150)
}

export function label(m: MoveLabel) {
  return `${Math.ceil(m.ply / 2)}${m.ply % 2 ? '.' : '...'} ${m.san}`
}

export function gameURL(g: Pick<Game, 'id' | 'color'>, ply: number) {
  return `https://lichess.org/${g.id}/${g.color}#${ply}`
}

export function gap(g: GameInfo) {
  if (g.rating == null || g.opponentRating == null) return
  return g.opponentRating - g.rating
}
