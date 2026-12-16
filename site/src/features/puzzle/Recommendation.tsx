import { ArrowUpRight, ChevronDown, RefreshCw } from 'lucide-preact'
import { themes, type Angle, type Review } from './api'

interface RecommendationProps {
  report: Review & { player: string }
  angle?: Angle
  busy: boolean
  onChoose: (theme: Angle) => void
}

export function Recommendation({ report, angle, busy, onChoose }: RecommendationProps) {
  const active = report.themes.find(theme => theme.angle === angle)
  return <section class="practice-report" aria-label="Training recommendation">
    <div class="bar">
      <h2>Training focus</h2>
      <span>@{report.player}</span>
    </div>
    <p>{report.checked} checked · {report.standard} standard · {report.analyzed} analyzed</p>
    {!active ? <p role="status">Too little evidence for a recommendation. Try a larger sample or another player.</p> : <>
      <div class="practice-bars" role="group" aria-label="Practice topics">
        {report.themes.map(({ angle: topic, games }) => <button key={topic} type="button"
          aria-pressed={angle === topic} disabled={busy} onClick={() => onChoose(topic)}>
          {themes[topic]}
          <span><i style={{ width: `${100 * games.length / report.themes[0].games.length}%` }} /></span>
          <strong>{games.length}</strong>
        </button>)}
      </div>
      <div class="bar evidence-summary">
        <span>{themes[active.angle]} in {active.games.length} {active.games.length === 1 ? 'game' : 'games'}</span>
        <button type="button" disabled={busy} onClick={() => onChoose(active.angle)}><RefreshCw />Another puzzle</button>
      </div>
      <details class="evidence" key={active.angle}>
        <summary>Why this theme? <ChevronDown /></summary>
        <p>Each game contributes one signal. We use your most serious marked error or a missed mate in one.
          With no such move, a checkmate loss suggests defense and a resignation can suggest a game phase.</p>
        <div>
          {active.games.map(({ gameId, ply, color, reason, move }) =>
            <a key={gameId} href={`https://lichess.org/${gameId}/${color}#${ply}`} target="_blank" rel="noreferrer">
              <span>{reason}{move && ` · ${Math.ceil(ply / 2)}${color === 'white' ? '.' : '...'} ${move}`}</span>
              <span>{gameId} <ArrowUpRight /></span>
            </a>)}
        </div>
      </details>
    </>}
  </section>
}
