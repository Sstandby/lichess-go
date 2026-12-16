import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { scanWins, type Cursor, type Win } from './api'
import { byOpponent } from './history'

type Status = 'scanning' | 'recent' | 'complete' | 'paused' | 'error'

export function useTitledWins(player: string) {
  const [wins, setWins] = useState<Win[]>([])
  const [checked, setChecked] = useState(0)
  const [status, setStatus] = useState<Status>('scanning')
  const [error, setError] = useState('')
  const cursor = useRef<Cursor | null>(null)
  const active = useRef<AbortController | null>(null)
  const players = useMemo(() => byOpponent(wins), [wins])

  function pause() {
    active.current?.abort()
  }

  async function scan() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setStatus('scanning')
    setError('')
    try {
      const more = await scanWins(player, cursor.current, controller.signal, batch => {
        if (active.current !== controller) return
        cursor.current = batch.cursor
        setChecked(n => n + batch.checked)
        const added = batch.wins
        if (added) setWins(previous => previous.concat(added))
      })
      if (active.current !== controller) return
      setStatus(controller.signal.aborted ? 'paused' : more ? 'recent' : 'complete')
    } catch (err) {
      if (active.current !== controller) return
      if (controller.signal.aborted) setStatus('paused')
      else {
        setStatus('error')
        setError((err as Error).message)
      }
    } finally {
      if (active.current === controller) active.current = null
    }
  }

  useEffect(() => {
    setWins([])
    setChecked(0)
    cursor.current = null
    void scan()
    return () => {
      pause()
      active.current = null
    }
  }, [player])

  return { players, winCount: wins.length, checked, status, error, scan, pause, canResume: cursor.current !== null }
}
