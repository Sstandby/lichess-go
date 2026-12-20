import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { ArrowRight, Check, ChevronRight, Download, Gem } from 'lucide-preact'
import type { Report } from '../shared'
import { dna } from '../style'
import { keyOf } from '../brilliance/analysis'
import { drawPiece, savePersonality } from './art'
import { designs, evidence, captions } from './styles'
import './personality.css'

export function Personality({ player, games, speed, group, reviews, show }: Report) {
  const { role, roles } = useMemo(() => dna(games, reviews), [games, reviews])
  const [tal, ...patterns] = roles
  const name = role?.name ?? 'Mixed style'
  const design = designs[name]
  const art = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  const [pending, setPending] = useState(false)
  const sample = `${games.length} ${speed === 'all' ? 'standard' : speed} games · ${group}`
  const { total, unchecked } = useMemo(() => {
    let total = 0, unchecked = 0
    for (const game of games) for (const move of game.sacrifices) {
      total++
      if (!reviews.has(keyOf(move))) unchecked++
    }
    return { total, unchecked }
  }, [games, reviews])

  useEffect(() => {
    void drawPiece(art.current!, name).catch(() => setError(true))
  }, [name])

  async function download() {
    setPending(true)
    setError(false)
    try {
      await savePersonality(player, name, sample, role ? captions[role.name] + ' · ' + evidence(role) : '')
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return <>
    <div class="personality-title">
      <h2>Chess personality</h2>
      <button class="secondary" disabled={pending} onClick={download}><Download />Save card</button>
    </div>
    <div class="personality-art" style={{ color: design.ink, backgroundColor: design.paper }}>
      <div>
        <span>@{player}</span>
        <h3>{name}</h3>
        <p>{design.description}</p>
        <small>{sample}</small>
      </div>
      <canvas ref={art} width="1080" height="900" aria-hidden="true" />
    </div>
    {error && <p role="alert">Could not load the card artwork. Check your connection and try again.</p>}
    {role && <p class="personality-evidence">You {role.rule} in <b>{evidence(role)}</b>.</p>}
    <div class="tal-progress">
      <div class="tal-icon" aria-hidden="true">!!</div>
      <div>
        <h3>Sons of Tal {tal.earned && <span><Check />Earned</span>}</h3>
        <p>Inspired by Mikhail Tal. {tal.earned
          ? `You found brilliant sacrifices in ${tal.n} different games.`
          : `Find brilliant sacrifices in at least ${tal.goal} games in this selection.`}</p>
        <small>{tal.earned ? 'Goal reached' : `${tal.n} / ${tal.goal} games`} · {unchecked ? `${unchecked} left to check` : total ? 'Scan complete' : 'No candidates'}</small>
      </div>
      <button class="secondary" onClick={() => show('brilliants')}>
        <Gem />{unchecked ? 'Check sacrifices' : total ? 'Review moves' : 'View criteria'}<ArrowRight />
      </button>
    </div>
    <div class="ins-heading"><h3>Playing styles</h3><small>Expand a style to see its rule</small></div>
    <div class="pattern-list">
      {patterns.map(r => <details key={r.name}>
        <summary>
          <ChevronRight /><b>{r.name}</b>
          <span>{r.d ? evidence(r) : 'No data'}</span>
          {r.earned && <Check class="positive" aria-label="Matched" />}
        </summary>
        <p>{designs[r.name].description} The threshold is {r.threshold}%.
          {r.d ? ` You ${r.rule} in ${evidence(r)}.` : ' No eligible observations in this selection.'}
          {!r.eligible && ' This pattern needs five observations.'}</p>
      </details>)}
    </div>
    <details class="ins-note">
      <summary>How your personality is chosen</summary>
      <p>Each base style requires at least five observations and two matches.
        The style furthest above its threshold in relative terms wins.
        These labels describe the selected games and can change with your filters.</p>
      <p>Sons of Tal takes priority once the scan finds a brilliant sacrifice in at least 1% of your games
        and in at least two different games. Multiple brilliant moves in one game count once.</p>
    </details>
  </>
}
