import { useMemo, useState } from 'preact/hooks'
import { ArrowDown, ChevronRight } from 'lucide-preact'
import type { Side } from '../game'
import { GameList, Meter, type Report } from '../shared'
import { pct, rate } from '../style'
import { OpeningResults, scoreLabel } from './OpeningResults'
import { difficultMatchups, recurring } from './patterns'
import './weaknesses.css'

function jump(id: string) {
  const heading = document.getElementById(id)!
  heading.focus({ preventScroll: true })
  heading.scrollIntoView({ block: 'start' })
}

export function Weaknesses({ games, reviews, speed }: Report) {
  const [side, setSide] = useState<Side | 'both'>('both')
  const sample = useMemo(() => side === 'both' ? games : games.filter(g => g.color === side), [games, side])
  const patterns = useMemo(() => recurring(sample, reviews), [sample, reviews])
  const { rows, baseline } = useMemo(() => difficultMatchups(sample), [sample])
  const analyzed = sample.filter(g => g.analyzed).length
  return <div class="weaknesses">
    <div class="weakness-title">
      <h2>Weaknesses</h2>
      <div class="ins-controls" role="group" aria-label="Your color">
        {(['both', 'white', 'black'] as const).map(color =>
          <button key={color} aria-pressed={side === color} disabled={color !== 'both' && !games.some(g => g.color === color)}
            onClick={() => setSide(color)}>
            {color !== 'both' && <img src={`./pieces/gioco/${color[0]}P.svg`} alt="" />}
            {color === 'both' ? 'Both colors' : color === 'white' ? 'White' : 'Black'}
          </button>)}
      </div>
    </div>
    <div class="weakness-index">
      <small>{sample.length} {sample.length === 1 ? 'game' : 'games'} · {analyzed} with analysis</small>
      <button onClick={() => jump('weakness-patterns')}>Recurring problems <ArrowDown /></button>
      <button onClick={() => jump('weakness-matchups')}>Matchups <ArrowDown /></button>
    </div>
    <OpeningResults games={sample} speed={speed} />
    <div class="ins-heading">
      <h3 id="weakness-patterns" tabIndex={-1}>Recurring problems</h3>
      <small>Games affected · Share</small>
    </div>
    <p>Each row counts games with the problem at least once. Expand it to see the sample, a training tip and the moves to review.</p>
    {!analyzed && <p class="ins-callout">No engine analysis in this selection. Phase errors and missed wins need evaluations.</p>}
    {!patterns.length && <p class="ins-callout">No problem was detected in two or more games. Try a larger selection.</p>}
    {patterns.map(({ name, entries, total, context, advice }) => {
      const share = pct(entries.length, total)
      return <details class="ins-row" key={name + side}>
        <summary><ChevronRight /><span>{name}</span><Meter value={share} /><small>{entries.length}</small><b>{rate(share)}</b></summary>
        <p><b>{entries.length} of {total}</b> {context}. {advice}</p>
        <GameList entries={entries} />
      </details>
    })}
    <div class="ins-heading">
      <h3 id="weakness-matchups" tabIndex={-1}>Difficult matchups</h3>
      <small>Games · Score</small>
    </div>
    <p>Your score was {scoreLabel(baseline)} across this selection. These groups cover opponent styles, rating gaps and time controls.</p>
    {!rows.length && <p class="ins-callout">No group met the review criteria. Try more games or include all time controls.</p>}
    {rows.map(({ name, description, games, score, wins, draws, losses }) =>
      <details class="ins-row" key={name + side}>
        <summary><ChevronRight /><span>{name}</span><Meter value={score * 100} /><small>{games.length}</small><b>{scoreLabel(score)}</b></summary>
        <p>{description} · {wins} wins, {draws} draws, {losses} losses. Review the losses first.</p>
        <GameList entries={games.filter(game => game.result === 'loss').map(game => ({ game, move: game.loss?.move }))} />
      </details>)}
    <details class="ins-note">
      <summary>How to interpret the patterns</summary>
      <p>Two games make a recurring problem. Phase rates use games with a score or judgment for your moves in that phase.
        A mistake is a recorded mistake or blunder, or an ungraded drop of at least 1.50.
        Without phase markers, the first ten moves count as the opening and the rest as the middlegame.</p>
      <p>Tactical themes describe the reply to a mistake or a back-rank mate. You can see the same game under several
        themes. Sacrifice blunders use the positions you’ve checked in Brilliant moves.</p>
      <p>Matchups follow the opening score rule against the entire selection. Groups covering every game are excluded.
        These results can reflect opponent strength, the time control or mistakes much later in the game.</p>
    </details>
  </div>
}
