import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Chess } from 'chess.js'
import { ArrowLeft, ChevronDown, ChevronRight, Search, Target } from 'lucide-preact'
import { Board } from '../../../board/Board'
import { GameList, type Report } from '../shared'
import { Exercise } from '../Exercise'
import { continuation } from '../repertoire'
import { openings, examplePly, type Grouping, type OpeningRow } from './openings'

const modes = [['openings', 'Openings'], ['variations', 'Variations'], ['moves', 'Move orders']] as const
export const scoreLabel = (value: number) => +(value * 100).toFixed(1) + '%'
const keyOf = (row: OpeningRow) => row.color + '-' + row.name
const sideName = (row: OpeningRow) => row.color === 'white' ? 'White' : 'Black'

function OpeningReview({ row, mode, move, speed }: { row: OpeningRow, mode: Grouping, move: number, speed: string }) {
  const [panel, setPanel] = useState<'practice' | 'games' | 'review'>('review')
  const focus = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (!first.current) {
      focus.current?.focus({ preventScroll: true })
      focus.current?.scrollIntoView({ block: 'start' })
    }
    first.current = false
  }, [panel])
  const { games, wins, draws, losses, score, baseline } = row
  const sample = games.find(g => g.result === 'loss') ?? games[0]
  const length = examplePly(sample, mode, move)
  const [step, setStep] = useState(length)
  const moves = useMemo(() => {
    const chess = new Chess()
    return sample.line.slice(0, length).map(token => chess.move(token))
  }, [sample, length])
  const fen = step ? moves[step - 1].after : moves[0].before
  const trainable = step < sample.line.length && fen.split(' ')[1] === row.color[0]
  const evaluated = games.filter(g => g.phases.some(p => p.phase === 'Opening'))
  const mistakes = evaluated.filter(g => g.phases.some(p => p.phase === 'Opening' && p.error))
  const delta = +((score - baseline) * 100).toFixed(1)
  if (panel !== 'review') return <div class="opening-extra" ref={focus} tabIndex={-1}>
    <button onClick={() => setPanel('review')}><ArrowLeft />Back to results</button>
    <h3>{row.name} · As {sideName(row)}</h3>
    {panel === 'practice' ? <Exercise puzzle={continuation(sample, step, fen)} speed={speed} /> : <>
      <p>Losses first. Open a game at your first recorded opening error or at the selected line.</p>
      <GameList entries={[...games].sort((a, b) => Number(b.result === 'loss') - Number(a.result === 'loss'))
        .map(game => {
          const ply = examplePly(game, mode, move)
          const error = game.phases.find(p => p.phase === 'Opening')?.error
          return { game, move: error ?? { ply, san: game.line[ply - 1] } }
        })} />
    </>}
  </div>
  return <div class="opening-review" ref={focus} tabIndex={-1}>
    <div class="opening-verdict">
      <div class="ins-kicker">As {sideName(row)} · {games.length} {games.length === 1 ? 'game' : 'games'}</div>
      <h3>{row.name}</h3>
      {mode !== 'moves' && <div class="opening-notation" role="group" aria-label="Example moves">
        {moves.map((m, i) => <button key={i} aria-pressed={i + 1 === step} onClick={() => setStep(i + 1)}>
          {i % 2 ? m.san : `${i / 2 + 1}. ${m.san}`}
        </button>)}
      </div>}
      <div class="opening-score">
        <strong>{scoreLabel(score)}</strong>
        <div>Group score<small>All as {sideName(row)} · {scoreLabel(baseline)}</small></div>
        <span class={delta < 0 ? 'negative' : 'positive'}>{delta > 0 ? '+' : ''}{delta} pp</span>
      </div>
      <div class="opening-record" aria-hidden="true">
        {[wins, draws, losses].map((n, i) => <i key={i} style={{ flex: n }} />)}
      </div>
      <div class="opening-legend">
        <span>{wins} {wins === 1 ? 'win' : 'wins'}</span>
        <span>{draws} {draws === 1 ? 'draw' : 'draws'}</span>
        <span>{losses} {losses === 1 ? 'loss' : 'losses'}</span>
      </div>
      <p>{games.length < 5 && <b>Small sample. </b>}
        {evaluated.length === 1 ? `Only one game has opening analysis. It shows ${mistakes.length ? 'an opening error' : 'no opening errors'}.`
          : evaluated.length ? `You made an opening mistake in ${mistakes.length} of ${evaluated.length} analyzed openings.`
          : 'No opening evaluations here. The score reflects final results.'}</p>
      <div class="opening-actions">
        <button class="secondary" disabled={!trainable} onClick={() => setPanel('practice')}>
          <Target />Practice reply
        </button>
        <button onClick={() => setPanel('games')}>
          View games <ChevronRight />
        </button>
      </div>
    </div>
    <div>
      <Board title={`Example ${sample.result} · ${sample.opponent}`} orientation={row.color} moves={moves} playback={{ step, goTo: setStep }} />
      {sample.opening && mode !== 'variations' && <small>{sample.opening.eco} · {sample.opening.name}</small>}
    </div>
  </div>
}

export function OpeningResults({ games, speed }: Pick<Report, 'games' | 'speed'>) {
  const [mode, setMode] = useState<Grouping>(() => games.some(g => g.opening?.name) ? 'openings' : 'moves')
  const [move, setMove] = useState(3)
  const [minimum, setMinimum] = useState(3)
  const [all, setAll] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [limit, setLimit] = useState(6)
  const review = useRef<HTMLDivElement>(null)
  const { rows, missing } = useMemo(() => openings(games, mode, move), [games, mode, move])
  const search = query.toLowerCase().trim()
  const filtered = rows.filter(r => (all || r.weak) && r.games.length >= minimum && r.name.toLowerCase().includes(search))
  const current = filtered.find(r => selected === keyOf(r)) ?? filtered[0]
  function reset() {
    setSelected('')
    setLimit(6)
  }
  return <>
    <div class="opening-filters">
      <div class="ins-controls" role="group" aria-label="Group openings by">
        {modes.map(([id, name]) => <button key={id} aria-pressed={mode === id}
          onClick={() => { setMode(id); setQuery(''); reset() }}>{name}</button>)}
      </div>
      {mode === 'moves' && <label class="ins-select">
        <select aria-label="Opponent move number" value={move} onChange={e => { setMove(+e.currentTarget.value); reset() }}>
          {[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map(n => <option key={n} value={n}>Through move {n}</option>)}
        </select><ChevronDown />
      </label>}
      <label class="ins-select">
        <select aria-label="Minimum games per group" value={minimum} onChange={e => {
          const n = +e.currentTarget.value
          setMinimum(n)
          if (n === 1) setAll(true)
          reset()
        }}>
          {[1, 3, 5, 10, 20, 50].map(n => <option key={n} value={n}>{n === 1 ? 'Any size' : n + '+ games'}</option>)}
        </select><ChevronDown />
      </label>
    </div>
    <div ref={review} class="opening-focus">
      {current ? <OpeningReview key={mode + keyOf(current)} row={current} mode={mode} move={move} speed={speed} />
        : <p class="ins-callout" role="status">{search ? 'No matching groups. Try another search or include other results.'
          : !rows.length ? mode === 'moves' ? 'No game reached this move. Choose an earlier turn.'
            : 'No opening names available. Try Move orders.'
          : 'No groups meet these filters. Choose Any size to inspect all results.'}</p>}
    </div>
    <div class="opening-search">
      <label class="ins-player"><Search />
        <input type="search" aria-label="Search opening results" value={query}
          placeholder={mode === 'moves' ? 'Search moves' : mode === 'variations' ? 'Name or ECO' : 'Search openings'}
          onInput={e => { setQuery(e.currentTarget.value); reset() }} />
      </label>
      <label><input type="checkbox" checked={all} onChange={e => { setAll(e.currentTarget.checked); reset() }} />Include other results</label>
    </div>
    {!!filtered.length && <div class="opening-ranking">
      <div><span>{all ? 'All groups' : 'To review'} · {filtered.length}</span><span>Games</span><span>Score</span><span>vs color</span></div>
      {filtered.slice(0, limit).map(row => {
        const delta = +((row.score - row.baseline) * 100).toFixed(1)
        return <button key={keyOf(row)} aria-pressed={current === row} onClick={() => {
          setSelected(keyOf(row))
          review.current?.scrollIntoView({ block: 'start' })
        }}>
          <span><img src={`./pieces/gioco/${row.color[0]}P.svg`} alt={sideName(row)} title={sideName(row)} />{row.name}</span>
          <span>{row.games.length}</span><b>{scoreLabel(row.score)}</b>
          <span class={delta < 0 ? 'negative' : ''}>{delta > 0 ? '+' : ''}{delta} pp</span><ChevronRight />
        </button>
      })}
      {limit < filtered.length && <button class="more-results" onClick={() => setLimit(limit + 12)}>Show more ({filtered.length - limit})</button>}
    </div>}
    {missing > 0 && <small class="opening-missing">{missing} {missing === 1 ? 'game' : 'games'} skipped
      {mode === 'moves' ? ' before the chosen move.' : ' without an opening name. Try Move orders.'}</small>}
    <details class="ins-note">
      <summary>How opening weaknesses are ranked</summary>
      <p>A win earns one point and a draw earns half. Score is points divided by games.
        The difference in percentage points (pp) compares each group with all your games as that color.</p>
      <p>We flag groups with at least three games and two losses when the score is below 50% or trails your
        color by at least five percentage points. We rank by total points below the higher of those two benchmarks
        (50% or your usual score). Small samples can change quickly.</p>
      <p>Openings use the family name. Variations use the full Lichess name and ECO code.
        Move orders match every move through the opponent’s chosen turn, including games with no opening label.</p>
      <p>The board shows one example up to your turn when possible. Practice starts from that position.
        Losing a game in a line does not establish that the opening caused the loss.</p>
    </details>
  </>
}
