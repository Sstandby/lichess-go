import { useMemo, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, ChevronDown, ClipboardPaste, Layers, LoaderCircle, Radio, Rabbit, Rocket, Search, Trash2, Turtle, Zap } from 'lucide-preact'
import { openings, parseLine } from './pgn'
import { Board } from '../../board/Board'
import { findGames, type GamePlayer, type OpeningResult } from './api'
import './opening.css'

const speeds = [
  { id: 'bullet', name: 'Bullet', Icon: Rocket },
  { id: 'blitz', name: 'Blitz', Icon: Zap },
  { id: 'rapid', name: 'Rapid', Icon: Rabbit },
  { id: 'classical', name: 'Classical', Icon: Turtle },
]
const filters = [{ id: 'all', name: 'All', Icon: Layers }, ...speeds]

function PlayerName({ player }: { player: GamePlayer }) {
  return <span class="player">{player.user?.name || player.name || 'Anonymous'} <small>{player.rating ?? '—'}</small></span>
}

function Matches({ result }: { result: OpeningResult }) {
  if (!result.matches.length) return <p class="message">No matches in {result.checked} ongoing games. Try a shorter line or check again later.</p>
  return <div class="games">
    {result.matches.map(({ id, speed, players, clock }) => {
      const Icon = speeds.find(s => s.id === speed)?.Icon ?? Radio
      return <a href={`https://lichess.org/${id}`} target="_blank" rel="noreferrer" key={id}>
        <span class="time"><Icon />{speed} {clock && <small>{clock.initial / 60}+{clock.increment}</small>}</span>
        <div class="players"><PlayerName player={players.white} /><small>vs</small><PlayerName player={players.black} /></div>
        <span class="watch">Watch <ArrowUpRight /></span>
      </a>
    })}
  </div>
}

export function OpeningFinder() {
  const params = new URLSearchParams(location.hash.split('?')[1])
  const [pgn, setPgn] = useState(params.get('pgn')?.slice(0, 16000) || openings[0].pgn)
  const [speed, setSpeed] = useState(speeds.find(s => s.id === params.get('speed'))?.id ?? 'all')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<OpeningResult>()
  const [error, setError] = useState('')
  const [pasteError, setPasteError] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const output = useRef<HTMLElement>(null)
  const { moves, error: invalid } = useMemo(() => parseLine(pgn), [pgn])
  const san = moves.map(m => m.san).join(' ')
  const preset = openings.find(o => o.pgn.replace(/\d+\. /g, '') === san)
  const channels = speed === 'all' ? speeds.map(s => s.id) : [speed]

  function update(text: string, filter = speed) {
    setPgn(text)
    setSpeed(filter)
    setError('')
    setPasteError('')
    setResult(undefined)
  }

  async function paste() {
    try {
      update(await navigator.clipboard.readText())
    } catch {
      setPasteError('Clipboard access is off. Paste directly into the field.')
      field.current?.focus()
    }
  }

  async function search() {
    if (busy || !moves.length) return
    setBusy(true)
    setResult(undefined)
    setError('')
    try {
      setResult(await findGames(channels, san))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
      requestAnimationFrame(() => {
        if (output.current && output.current.getBoundingClientRect().top > window.innerHeight - 150) {
          output.current.scrollIntoView({ block: 'start' })
        }
      })
    }
  }

  return <>
    <div class="workspace">
      <form class="finder" onSubmit={event => { event.preventDefault(); void search() }}>
        <div class="field">
          <div class="bar">
            <label for="pgn">PGN moves</label>
            <label class="examples">
              Load example <ChevronDown />
              <select aria-label="Load example" value="" disabled={busy} onChange={event => {
                update(event.currentTarget.value)
                event.currentTarget.value = ''
              }}>
                <option value="" disabled>Choose an opening</option>
                {openings.map(o => <option value={o.pgn} key={o.name}>{o.name}</option>)}
              </select>
            </label>
          </div>
          <div class={`editor${invalid ? ' invalid' : ''}`}>
            <textarea ref={field} id="pgn" spellcheck={false} value={pgn} readOnly={busy}
              placeholder="Paste your PGN here, starting with move 1…" aria-invalid={!!invalid}
              onInput={event => update(event.currentTarget.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault()
                  void search()
                }
              }} />
            <div class="bar edit-tools">
              <span>{moves.length} {moves.length === 1 ? 'ply' : 'plies'}</span>
              <div>
                <button type="button" disabled={busy} onClick={paste}><ClipboardPaste />Paste</button>
                <button type="button" disabled={busy || !pgn} onClick={() => { update(''); field.current?.focus() }}><Trash2 />Clear</button>
              </div>
            </div>
          </div>
          {(invalid || pasteError) && <p role="alert">{invalid || pasteError}</p>}
        </div>
        <fieldset disabled={busy}>
          <legend>Time control</legend>
          <div class="filters">
            {filters.map(({ id, name, Icon }) => <button type="button" key={id} aria-pressed={id === speed}
              onClick={() => update(pgn, id)}><Icon />{name}</button>)}
          </div>
        </fieldset>
        <div class="submit">
          <button type="submit" class="primary" disabled={!moves.length || busy}>
            {busy ? <><LoaderCircle class="spin" />Searching Lichess TV…</> : <><Search />Search games</>}
          </button>
          <p>Checks up to {channels.length * 30} games on Lichess TV. Moves may be delayed.</p>
        </div>
      </form>
      <Board key={san} moves={moves} title={preset?.name ?? (moves.length ? 'Custom line' : 'Starting position')} />
    </div>
    <section class="results" ref={output} aria-live="polite" aria-busy={busy}>
      <div class="bar">
        <h2>Matching games</h2>
        {result ? <span>{result.matches.length} of {result.checked} games checked</span>
          : <a href="https://lichess.org/games" target="_blank" rel="noreferrer"><Radio /> Lichess TV <ArrowUpRight /></a>}
      </div>
      {busy ? <p class="message">Comparing the opening moves of ongoing games…</p>
        : error ? <p role="alert">{error}</p>
        : result ? <Matches result={result} />
        : <p class="message">Search to see who played these exact moves from the starting position.</p>}
      <a class="ins-entry" href="#insights?view=openings">Explore your repertoire in Opening DNA <ArrowUpRight /></a>
    </section>
  </>
}
