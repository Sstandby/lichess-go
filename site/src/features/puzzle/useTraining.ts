import { useEffect, useRef, useState } from 'preact/hooks'
import { username } from '../../lichess/username'
import { getPuzzle, reviewGames, type Angle, type Review } from './api'
import { puzzleLine, type Exercise } from './solution'

type Activity = 'idle' | 'daily' | 'review' | 'puzzle'

export function useTraining(initial: string) {
  const [personal, setPersonal] = useState(!!initial)
  const [daily, setDaily] = useState<Exercise>()
  const [practice, setPractice] = useState<Exercise>()
  const [report, setReport] = useState<(Review & { player: string })>()
  const [angle, setAngle] = useState<Angle>()
  const [error, setError] = useState('')
  const [activity, setActivity] = useState<Activity>('idle')
  const current = useRef<AbortController | null>(null)

  function cancel() {
    current.current?.abort()
    setActivity('idle')
    setError('')
  }

  async function run(job: (signal: AbortSignal) => Promise<void>) {
    cancel()
    const controller = new AbortController()
    current.current = controller
    const { signal } = controller
    try {
      await job(signal)
    } catch (err) {
      if (!signal.aborted) setError((err as Error).message)
    } finally {
      if (!signal.aborted) setActivity('idle')
    }
  }

  function loadDaily() {
    return run(async signal => {
      setActivity('daily')
      const data = await getPuzzle(signal)
      if (!signal.aborted) setDaily(puzzleLine(data))
    })
  }

  async function loadPractice(signal: AbortSignal, theme: Angle) {
    setActivity('puzzle')
    setPractice(undefined)
    setAngle(theme)
    const data = await getPuzzle(signal, theme)
    if (!signal.aborted) setPractice(puzzleLine(data))
  }

  function recommend(input: string, limit: number) {
    const player = username(input)
    if (!player) {
      setError('Enter a Lichess username, @handle or profile URL.')
      return
    }
    return run(async signal => {
      setActivity('review')
      setPractice(undefined)
      setReport(undefined)
      setAngle(undefined)
      const review = await reviewGames(player, limit, signal)
      if (signal.aborted) return
      setReport({ ...review, player })
      if (review.themes.length) await loadPractice(signal, review.themes[0].angle)
    })
  }

  function switchMode(forPlayer: boolean) {
    if (personal === forPlayer) return
    cancel()
    setPersonal(forPlayer)
    if (!forPlayer && !daily) void loadDaily()
  }

  useEffect(() => {
    if (!initial) void loadDaily()
    return () => current.current?.abort()
  }, [])

  return {
    personal, switchMode, daily, practice, report, angle, activity, error, cancel, loadDaily, recommend,
    next: (theme: Angle) => run(signal => loadPractice(signal, theme)),
  }
}
