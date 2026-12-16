import { ArrowUpRight, Check, ChevronDown, Copy, Gauge, UsersRound } from 'lucide-preact'
import { useEffect, useState } from 'preact/hooks'
import type { Exercise } from './solution'

function SharePuzzle({ id }: { id: string }) {
  const url = `https://lichess.org/training/${id}`
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  useEffect(() => {
    if (state !== 'copied') return
    const timer = setTimeout(() => setState('idle'), 2200)
    return () => clearTimeout(timer)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      setState('manual')
    }
  }

  return <div class="share-puzzle">
    <a href={url} target="_blank" rel="noreferrer">Solve on Lichess <ArrowUpRight /></a>
    {state === 'manual' ? <input aria-label="Puzzle link" ref={el => el?.select()} value={url} readOnly onBlur={() => setState('idle')} /> :
      <button type="button" class="secondary" onClick={copy}>
        {state === 'copied' ? <><Check />Copied</> : <><Copy />Copy link</>}
      </button>}
  </div>
}

export function PuzzleInfo({ exercise, daily }: { exercise: Exercise, daily: boolean }) {
  const { start, game, puzzle } = exercise
  const white = start.split(' ')[1] === 'w'
  return <section class="puzzle-info" aria-label="Puzzle details">
    <div class="turn">
      <img src={`./pieces/gioco/${white ? 'w' : 'b'}K.svg`} alt="" />
      <div>
        <h2>{white ? 'White' : 'Black'} to move</h2>
        <p>Find the best move.</p>
      </div>
    </div>
    <div class="puzzle-stats">
      <div><span><Gauge />Rating</span><strong>{puzzle.rating || '—'}</strong></div>
      {puzzle.plays !== undefined && <div><span><UsersRound />Attempts</span><strong>{puzzle.plays.toLocaleString('en-US')}</strong></div>}
    </div>
    {daily && !!game.players?.length && <div class="puzzle-source">
      <div class="bar">
        <h3>Source game</h3>
        {game.id && <a href={`https://lichess.org/${game.id}#${puzzle.initialPly == null ? 0 : puzzle.initialPly + 1}`} target="_blank" rel="noreferrer">
          {[game.perf?.name, game.clock].filter(Boolean).join(' · ') || 'Open game'}<ArrowUpRight />
        </a>}
      </div>
      {game.players.map(player => <div class="source-player" key={player.color}>
        <i class={player.color} role="img" aria-label={player.color} />
        <span>{player.title && <b>{player.title} </b>}{player.name}</span>
        <span>{player.rating}</span>
      </div>)}
    </div>}
    {!!puzzle.themes?.length && <details class="puzzle-themes">
      <summary>Reveal themes <ChevronDown /></summary>
      <div>{puzzle.themes.map(theme => <span key={theme}>{theme.replace(/([A-Z0-9])/g, ' $1').toLowerCase()}</span>)}</div>
    </details>}
    <SharePuzzle key={puzzle.id} id={puzzle.id} />
  </section>
}
