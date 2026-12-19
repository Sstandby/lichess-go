import { useState } from 'preact/hooks'
import { AtSign, CalendarDays, ChevronDown, LoaderCircle, ScanSearch, Target, UserRound } from 'lucide-preact'
import { PuzzleBoard } from './PuzzleBoard'
import { PuzzleInfo } from './PuzzleInfo'
import { Recommendation } from './Recommendation'
import { useTraining } from './useTraining'
import './puzzle.css'

const loading = { daily: 'Loading today’s puzzle…', review: 'Reviewing games…', puzzle: 'Finding a puzzle…', idle: '' }

export function DailyPuzzle() {
  const initial = new URLSearchParams(location.hash.split('?')[1]).get('player') ?? ''
  const [name, setName] = useState(initial)
  const [limit, setLimit] = useState(10)
  const { personal, switchMode, daily, practice, report, angle, activity, error, cancel, loadDaily, recommend, next } = useTraining(initial)
  const busy = activity !== 'idle'
  const exercise = personal ? practice : daily

  return <div class="training">
    <div class="puzzle-setup">
      <div class="practice-mode" role="group" aria-label="Puzzle mode">
        <button type="button" aria-pressed={!personal} onClick={() => switchMode(false)}><CalendarDays />Today</button>
        <button type="button" aria-pressed={personal} onClick={() => switchMode(true)}><UserRound />For a player</button>
      </div>
      {personal && <form class="practice-form" onSubmit={e => { e.preventDefault(); void recommend(name, limit) }}>
        <label class="practice-name">
          <AtSign />
          <input aria-label="Lichess username" placeholder="Lichess username" value={name} disabled={busy}
            spellcheck={false} autoComplete="off" onInput={e => setName(e.currentTarget.value)} />
        </label>
        <label class="practice-count">
          <select aria-label="Recent games" value={limit} disabled={busy} onChange={e => setLimit(Number(e.currentTarget.value))}>
            {[10, 20, 50, 100].map(n => <option key={n} value={n}>Last {n} games</option>)}
          </select>
          <ChevronDown />
        </label>
        {busy ? <button type="button" class="secondary" onClick={cancel}>Cancel</button> :
          <button class="primary" type="submit" disabled={!name.trim()}><ScanSearch />Recommend a puzzle</button>}
      </form>}
      {error && <div class="practice-error">
        <p role="alert">{error}</p>
        {!personal && <button type="button" class="secondary" onClick={loadDaily}>Retry</button>}
      </div>}
      {personal && <a class="ins-entry" href={'#insights?view=blind&player=' + encodeURIComponent(name)}>Train on positions from your games</a>}
      {personal && report && <Recommendation report={report} angle={angle} busy={busy} onChoose={next} />}
    </div>

    {exercise ? <>
      <PuzzleBoard key={exercise.puzzle.id} exercise={exercise} daily={!personal} />
      <PuzzleInfo key={exercise.puzzle.id} exercise={exercise} daily={!personal} />
    </> : <div class="practice-empty">
      <div>{busy ? <LoaderCircle class="spin" /> : <Target />}</div>
      {busy ? <div role="status"><h2>{loading[activity]}</h2></div> : personal ? <>
        <h2>Practice from recent games</h2>
        <p>Choose a player and a sample size. We’ll look for recurring errors in finished standard games and match them to a Lichess puzzle.</p>
      </> : <h2>Daily puzzle unavailable</h2>}
    </div>}
  </div>
}
