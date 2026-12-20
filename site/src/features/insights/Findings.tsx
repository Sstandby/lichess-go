import { useState } from 'preact/hooks'
import { ChevronRight } from 'lucide-preact'
import { type Report, GameList, Meter, fmt, rating } from './shared'
import { breakdown, opponents, progress, sessions } from './trends'
import { pct, rate, winRate, profile, similarity, type Style } from './style'
import masters from './masters.json'

export function Losses({ games }: Report) {
  const groups = breakdown(games)
  const losses = games.filter(g => g.result === 'loss')
  const evaluated = losses.filter(g => g.analyzed)
  const lostLead = evaluated.filter(g => g.ahead)
  return <>
    <h2>Where games slip away</h2>
    <p>{losses.length} losses in {games.length} games. {evaluated.length} have engine evaluations.</p>
    {evaluated.length > 0 && <p class="ins-callout">
      You reached <b>+3.00 or a forced mate</b> in {lostLead.length} of {evaluated.length} analyzed losses.
      {lostLead.length > 0 && ' Replay those positions and look for a way to simplify.'}
    </p>}
    {groups.map(([reason, entries]) => {
      const percent = pct(entries.length, losses.length)
      return <details class="ins-row" key={reason}>
        <summary><ChevronRight /><span>{reason}</span><Meter value={percent} /><small>{entries.length}</small><b>{rate(percent)}</b></summary>
        <GameList entries={entries} />
      </details>
    })}
    {!!groups.length && <details class="ins-note"><summary>How the turning point is chosen</summary>
      <p>Each loss counts once. Clock and disconnect results take priority, followed by a lost advantage and
        an endgame within half a pawn. We link to the biggest subsequent drop. Other games use the last
        crossing of −2.00 or a large personal mistake. Missing phases default to ten opening moves, then
        middlegame. Without a clear swing we link to the final position.</p>
    </details>}
  </>
}

export function Tilt({ archive, games, speed }: Report) {
  const rows = sessions(archive, games)
  const base = rows[0].thinking, after = rows[5].thinking
  const change = base && after != null ? Math.round(100 * (after / base - 1)) : undefined
  return <>
    <h2>Tilt detector</h2>
    <p>{speed === 'all' ? 'Sessions include all time controls.' : 'Compare games within the same time control.'} Breaks of 30 minutes reset the streak. These patterns cannot establish a player’s mood.</p>
    {change != null && change !== 0 && <p class="ins-callout">After three or more consecutive losses, you spent
      <b> {Math.abs(change)}% {change < 0 ? 'less' : 'more'} time</b> per move than your average across the sample
      ({rows[5].timed} games with clocks).</p>}
    <div class="ins-scroll">
      <table><thead><tr><th>Situation</th><th>Games</th><th>Wins</th><th>Time / move</th><th>New line</th><th>Errors / game</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.label}>
          <th>{r.label}</th><td>{r.games.length}</td>
          <td>{rate(r.wins)}<Meter value={r.wins} /></td>
          <td>{fmt(r.thinking, 's')}</td><td>{rate(r.changes)}</td><td>{fmt(r.mistakes)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <details class="ins-note"><summary>Session rules and sample sizes</summary>
      <p>Days use your local time. A new line means a change in your first two moves since your previous game as that color.
        Rows can overlap. Streaks include games outside the rating filter. Errors count mistakes and blunders or
        ungraded drops of at least 1.50. Thinking time excludes the first turn.</p>
      {rows.map(r => <p key={r.label}>{r.label} · {r.timed} with clocks · {r.evaluated} analyzed · {rating(r.games, true)} average opponent</p>)}
    </details>
  </>
}

export function Growth({ games, all }: Report) {
  const half = Math.floor(games.length / 2)
  const size = all ? half : Math.min(100, half)
  if (!size) return <p>Two completed games are needed to compare periods.</p>
  const recent = games.slice(0, size), older = games.slice(size, all ? undefined : size * 2)
  const before = progress(older)
  return <>
    <h2>Beyond the rating</h2>
    <p>Your last {size} games against the previous {older.length}. Average opponent rating went from {rating(older, true)} to {rating(recent, true)}.</p>
    <div class="ins-scroll">
      <table><thead><tr><th>Measure</th><th>Previous</th><th>Recent</th><th>Change</th></tr></thead>
        <tbody>{progress(recent).map(({ name, value, lower, n }, i) => {
          const prior = before[i].value
          const delta = value == null || prior == null ? undefined : +(value - prior).toFixed(2)
          const suffix = i ? '%' : '', digits = i ? 0 : 2
          return <tr key={name}>
            <th>{name}</th><td>{fmt(prior, suffix, digits)}<small>n = {before[i].n}</small></td>
            <td>{fmt(value, suffix, digits)}<small>n = {n}</small></td>
            <td class={!delta ? '' : (lower ? delta < 0 : delta > 0) ? 'positive' : 'negative'}>
              {delta != null && delta > 0 ? '+' : ''}{fmt(delta, i ? ' pp' : '', digits)}</td>
          </tr>
        })}</tbody>
      </table>
    </div>
    <p>Changes in rates use percentage points. Conversion and recovery use ±3.00.
      Endgame precision is the share of evaluated endgame moves losing at most 50 centipawns.
      Counts refer to games, except for that row, which counts moves.</p>
  </>
}

export function Nemesis({ games }: Report) {
  const groups = opponents.map(([name, note]) => {
    const sample = games.filter(g => g.opponents.includes(name))
    return { name, note, sample, wins: winRate(sample) }
  }).sort((a, b) => (a.wins ?? 101) - (b.wins ?? 101))
  const low = groups.find(g => g.sample.length >= 5 && g.wins! < winRate(games)!)
  return <>
    <h2>Your nemesis</h2>
    <p>Opponent patterns in these games. One opponent can fit more than one group.</p>
    {low && <p class="ins-callout">Your lowest win rate in groups of at least five games was against
      <b> {low.name.toLowerCase()} ({rate(low.wins)})</b>. Your overall win rate was {rate(winRate(games))}.
      Start with the losses below.</p>}
    <div class="ins-heading"><h3>Playing patterns</h3><small>Games · Win rate</small></div>
    {groups.map(({ name, note, sample, wins }) => <details class="ins-row" key={name}>
      <summary><ChevronRight /><span>{name}</span><Meter value={wins} /><small>{sample.length}</small><b>{rate(wins)}</b></summary>
      <p>{note}. Average opponent rating {rating(sample, true)}.</p>
      <GameList entries={sample.slice().sort((a, b) => Number(b.result === 'loss') - Number(a.result === 'loss')).map(game => ({ game }))} />
    </details>)}
    <p class="ins-foot">A forcing move is a check or capture. These groups describe the moves observed here, not permanent player labels.</p>
  </>
}

export function Masters({ games }: Report) {
  const player = profile(games.map(g => g.style))
  const [pick, setPick] = useState('')
  const sorted = masters.map(m => ({ ...m, score: similarity(player, m.style) })).sort((a, b) => b.score - a.score)
  const selected = sorted.find(m => m.name === pick) ?? sorted[0]
  return <>
    <h2>Grandmaster match</h2>
    <p>Compare style across {games.length} games with ten players from the 2024 World Rapid and Blitz Championships.</p>
    <div class="ins-match">
      <div>{sorted.map(m => <button key={m.name} aria-pressed={m === selected} onClick={() => setPick(m.name)}>
        <span>{m.name}</span><Meter value={m.score} /><b>{rate(m.score)}</b>
      </button>)}</div>
      <section>
        <h3>{selected.name}</h3><small>{selected.games} games · You / GM</small>
        {(Object.keys(player) as (keyof Style)[]).map(k =>
          <div key={k}><span>{k}</span><strong>{rate(Math.round(player[k] * 100))}</strong><span>{rate(Math.round(selected.style[k] * 100))}</span></div>)}
      </section>
    </div>
    <details class="ins-note"><summary>How similarity works</summary>
      <p>We subtract the mean absolute difference across 11 frequencies from 100%. This measures overlap in habits,
        independent of rating and results. Shared rare habits can bring scores close together.</p>
      <p>Checks and captures are average shares of moves. Other rows count games. We compare first moves, castling,
        early queen moves, flank pawn pushes and piece trades, ten quiet moves and material offers followed by check.</p>
      <a href="https://database.lichess.org/#broadcasts" target="_blank" rel="noreferrer">Lichess broadcast archive</a>
    </details>
  </>
}
