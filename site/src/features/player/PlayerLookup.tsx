import { useEffect, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, AtSign, ChartNoAxesCombined, CalendarDays, Clock3, Gamepad2, Puzzle, Search } from 'lucide-preact'
import { examplePlayer, getPlayer, getRatingHistory, type Player, type RatingHistory } from './api'
import { username } from '../../lichess/username'
import { number } from './history'
import { activeRatings, Performance } from './Performance'
import { TitledWins } from './TitledWins'
import './player.css'

interface Profile {
  player: Player
  history?: RatingHistory[]
  historyError?: string
  captured?: string
}

function Identity({ player }: { player: Player }) {
  const since = player.createdAt && new Date(player.createdAt).toLocaleDateString('en', { month: 'short', year: 'numeric' })
  const hours = Math.floor((player.playTime?.total ?? 0) / 3600)
  return <div class="player-id">
    <div class="avatar"><img src="./pieces/gioco/wN.svg" alt="" /></div>
    <div>
      <h2>
        <a href={`https://lichess.org/@/${encodeURIComponent(player.id)}`} target="_blank" rel="noreferrer">
          {player.title && <span class="chess-title">{player.title}</span>}
          <span>{player.username || player.id}</span><ArrowUpRight />
        </a>
      </h2>
      {player.profile?.realName && <p>{player.profile.realName}</p>}
      <div class="player-meta">
        {since && <span><CalendarDays />Joined {since}</span>}
        {player.count && <span><Gamepad2 />{number(player.count.all)} games</span>}
        {hours > 0 && <span><Clock3 />{number(hours)}h played</span>}
        <a href={`#puzzle?player=${encodeURIComponent(player.username || player.id)}`}><Puzzle />Practice</a>
        <a href={`#insights?player=${encodeURIComponent(player.username || player.id)}`}><ChartNoAxesCombined />Insights</a>
      </div>
    </div>
  </div>
}

export function PlayerLookup() {
  const [name, setName] = useState(examplePlayer)
  const [profile, setProfile] = useState<Profile>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const current = useRef<AbortController | null>(null)

  async function lookup() {
    const id = username(name)
    if (!id) {
      setError('Enter a Lichess username, @handle or profile URL.')
      return
    }
    current.current?.abort()
    current.current = new AbortController()
    const { signal } = current.current
    setProfile(undefined)
    setError('')
    setLoading(true)
    try {
      const player = await getPlayer(id, signal)
      if (signal.aborted) return
      setLoading(false)
      if (player.disabled || !activeRatings(player).length) {
        setProfile({ player, history: [] })
        return
      }
      setProfile({ player })
      try {
        const history = await getRatingHistory(player.id, signal)
        if (!signal.aborted) setProfile({ player, ...history })
      } catch (err) {
        if (!signal.aborted) setProfile({ player, history: [], historyError: (err as Error).message })
      }
    } catch (err) {
      if (!signal.aborted) {
        setError((err as Error).message)
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    void lookup()
    return () => current.current?.abort()
  }, [])

  const player = profile?.player
  return <div class="profile">
    <div class="profile-heading">
      <form class="player-search" onSubmit={e => { e.preventDefault(); void lookup() }}>
        <label>
          <AtSign />
          <input aria-label="Lichess username" placeholder="Username or profile URL" autoComplete="off"
            spellcheck={false} value={name} onFocus={event => event.currentTarget.select()}
            onInput={event => { setName(event.currentTarget.value); setError('') }} />
        </label>
        <button class="primary" type="submit" disabled={!name.trim()}><Search />Look up</button>
      </form>
      {loading && <div aria-hidden="true" class="identity-loading" />}
      {player && !player.disabled && <Identity player={player} />}
    </div>
    {error && <p role="alert">{error}</p>}
    {loading && <div class="profile-loading" role="status" aria-label="Loading profile"><div /><div /></div>}
    {profile && (profile.player.disabled ? <p class="message">This account is closed.</p> : <>
      <Performance key={profile.player.id} {...profile} />
      {profile.history && <TitledWins key={profile.player.id} player={profile.player.id} />}
    </>)}
  </div>
}
