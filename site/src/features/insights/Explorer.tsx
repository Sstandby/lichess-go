import { useEffect, useRef, useState } from 'preact/hooks'
import { request } from '../../lichess/client'
import { pct, rate } from './style'

interface Stats { white: number, draws: number, black: number }
interface Result extends Stats { moves: (Stats & { san: string })[] }
const total = (s: Stats) => s.white + s.draws + s.black
const bands = [0, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500]

export function Explorer({ fen, rating, speed }: { fen: string, rating?: number, speed: string }) {
  const [results, setResults] = useState<Partial<Record<'masters' | 'peers', Result>>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  const band = bands.findLast(r => rating != null && r <= rating)
  const next = bands.find(r => r > (band ?? 0))
  async function lookup(source: 'peers' | 'masters') {
    if (busy) return
    const controller = new AbortController()
    current.current = controller
    setBusy(source)
    setError('')
    try {
      const result = await request<Result>(source, fen, JSON.stringify({ rating: band, speed }), controller.signal)
      if (!controller.signal.aborted) setResults(old => ({ ...old, [source]: result }))
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message)
    } finally {
      if (!controller.signal.aborted) setBusy('')
    }
  }
  return <div class="ins-explorer">
    <h3>Other players’ choices</h3>
    {(['peers', 'masters'] as const).map(source => {
      const result = results[source]
      const range = next ? `${band}–${next - 1}` : `${band}+`
      const cohort = source === 'peers' ? `${range} · ${speed}` : 'Masters'
      if (source === 'peers' && speed === 'all') return <small key={source}>Select one report time control to compare with peers.</small>
      if (source === 'peers' && band == null) return <small key={source}>No rating available for peer comparison.</small>
      return <div key={source}>
        {result ? <>
          <small>{cohort} · {total(result).toLocaleString('en')} games</small>
          <div class="ins-chips">{result.moves?.map(m => <span key={m.san}>{m.san} <b>{rate(pct(total(m), total(result)))}</b></span>)}</div>
        </> : <button class="secondary" disabled={!!busy} onClick={() => void lookup(source)}>
          {busy === source ? 'Loading…' : cohort}</button>}
      </div>
    })}
    {error && <p role="alert">{error}</p>}
    <small>Each lookup sends this position to Lichess Opening Explorer. Peer results may require sign-in.</small>
  </div>
}
