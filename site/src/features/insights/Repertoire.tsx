import { useMemo, useState } from 'preact/hooks'
import { Chess, type Move } from 'chess.js'
import { ChevronRight, Radio, Target } from 'lucide-preact'
import { Board } from '../../board/Board'
import { type Side, label, gameURL } from './game'
import { GameList, type Report } from './shared'
import { tree, trouble } from './repertoire'
import { position } from './training'
import { Exercise } from './Exercise'
import { Explorer } from './Explorer'
import { pct, rate, winRate } from './style'

export function Repertoire({ games, speed }: Report) {
  const [side, setSide] = useState<Side>(games.some(g => g.color === 'white') ? 'white' : 'black')
  const [path, setPath] = useState<string[]>([])
  const [step, setStep] = useState(0)
  const line = path.slice(0, step)
  const [training, setTraining] = useState(false)
  const root = useMemo(() => tree(games.filter(g => g.color === side)), [games, side])
  const chess = new Chess()
  const moves: Move[] = []
  let node = root
  for (const san of line) {
    node = node.children.get(san)!
    moves.push(chess.move(san))
  }
  const branches = [...node.children.values()].sort((a, b) => b.games.length - a.games.length)
  const common = trouble(node.games, line.length)
  const example = node.games.find(g => g.moves.length > line.length && g.moves[line.length].best)
    ?? node.games.find(g => g.moves.length > line.length)
  const name = node.games.find(g => g.opening?.ply === line.length)?.opening?.name
  const fen = chess.fen()
  const next = chess.turn() === 'w' ? 'White' : 'Black'
  for (const san of path.slice(step)) moves.push(chess.move(san))
  function follow(path: string[]) {
    setPath(path)
    setStep(path.length)
    setTraining(false)
  }
  return <>
    <h2>Opening DNA</h2>
    <p>Follow your repertoire up to move 20. Each branch shows its share of games at this position and your win rate.</p>
    <div class="ins-tools">
      <div class="ins-pieces">{(['white', 'black'] as const).map(c =>
        <button key={c} aria-pressed={side === c} disabled={!games.some(g => g.color === c)}
          onClick={() => { setSide(c); follow([]) }}>As {c === 'white' ? 'White' : 'Black'}</button>)}</div>
      <small>{node.games.length} games · {rate(winRate(node.games))} wins</small>
    </div>
    <div class="ins-path">
      <button onClick={() => follow([])}>Start</button>
      {line.map((san, i) => <button key={i} onClick={() => follow(line.slice(0, i + 1))}>
        <ChevronRight />{i % 2 === 0 ? Math.floor(i / 2) + 1 + '.' : ''}{san}</button>)}
    </div>
    {training && example ? <>
      {next.toLowerCase() !== side && <p>Play the opponent’s side in this position. The original move below is theirs.</p>}
      <Exercise key={fen} puzzle={position(example, example.moves[line.length])} speed={speed} />
    </> : <div class="ins-split">
      <Board key={side} title={name ?? (line.length ? 'Selected line' : 'Starting position')} moves={moves} orientation={side}
        playback={{ step, goTo: setStep }} />
      <div class="ins-tree">
        <div class="bar"><h3>{next} to move</h3><small>Played · Wins</small></div>
        {!branches.length && <p>{line.length === 40 ? 'Move 20 reached.' : 'End of the recorded line.'}</p>}
        {branches.map(b => {
          const m = b.move!
          const opening = b.games.find(g => g.opening?.ply === m.ply)?.opening
          const share = pct(b.games.length, node.games.length)
          return <button key={m.san} onClick={() => follow([...line, m.san])} style={{ '--share': share + '%' }}>
            <strong>{m.san}</strong><small>{b.games.length} · {rate(share)}</small><b>{rate(winRate(b.games))}</b><ChevronRight />
            {opening && <span>{opening.name}</span>}
          </button>
        })}
      </div>
    </div>}
    <div class="ins-tools">
      {example && <button class="secondary" onClick={() => setTraining(!training)}><Target />{training ? 'Back to tree' : 'Train here'}</button>}
      {!!line.length && <a href={'#opening?pgn=' + encodeURIComponent(line.join(' ')) + '&speed=' + speed}><Radio />Find live games</a>}
    </div>
    {!training && <Explorer key={fen} fen={fen} speed={speed} rating={node.games.find(g => g.rating)?.rating} />}
    <div class="ins-heading"><h3>Your games in this line</h3></div>
    {common.length > 0 && <p class="ins-callout">
      {common.length === 1 ? 'One mistake to review' : `The same mistake occurred in ${common.length} games`}
      {' · '}<a href={gameURL(common[0].game, common[0].move.ply)} target="_blank" rel="noreferrer">{label(common[0].move)}</a>
    </p>}
    <GameList key={side + line.join(' ')} entries={node.games.map(game => ({ game, move: game.moves[line.length - 1] }))} />
  </>
}
