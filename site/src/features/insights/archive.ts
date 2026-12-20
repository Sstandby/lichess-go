import { request } from '../../lichess/client'
import type { Summary } from './summary'
import type { ExportGame } from './game'
import sampleURL from './thibault.json.gz?url'

export const limits = [100, 200, 300, 500, 'all'] as const
type GameLimit = typeof limits[number]
export const gameLimit = (value: string | null) => limits.find(n => String(n) === value) ?? 200

export interface Query {
  player: string
  speed: string
  limit: GameLimit
  demo?: boolean
  older?: boolean
}

export const sample: Query = { player: 'thibault', speed: 'blitz', limit: 200, demo: true }
export interface Archive extends Query { games: Summary[], skipped: number, partial?: string }
export interface Progress { processed: number, usable: number, oldest?: number }

async function snapshot(signal: AbortSignal) {
  const res = await fetch(sampleURL, { signal })
  if (!res.ok) throw new Error('Could not load the example games.')
  const bytes = new Uint8Array(await res.arrayBuffer())
  const blob = new Blob([bytes])
  const stream = bytes[0] === 0x1f ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream()
  return await new Response(stream).json() as ExportGame[]
}

export function loadArchive(query: Query, signal: AbortSignal, progress: (value: Progress) => void) {
  signal.throwIfAborted()
  const { player, limit, speed, demo } = query
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const stream = new AbortController()
  return new Promise<Archive>((resolve, reject) => {
    const games: Summary[] = []
    let received = 0, processed = 0, done = false
    let oldest: number | undefined
    let interrupted: string | undefined
    function finish(partial?: string) {
      if (!partial && (!done || processed < received)) return
      const kind = speed === 'all' ? 'standard' : speed
      if (!games.length) return reject(new Error(partial ?? interrupted ?? `No replayable ${kind} games found for ${player}. Try another time control.`))
      games.sort((a, b) => b.start - a.start)
      resolve({ ...query, games, skipped: processed - games.length, partial: partial ?? interrupted })
    }
    function enqueue(game: ExportGame) {
      if (signal.aborted) return
      received++
      worker.postMessage({ player, game })
    }
    worker.onmessage = ({ data }: MessageEvent<Summary | undefined>) => {
      if (data) {
        games.push(data)
        if (data.start && (!oldest || data.start < oldest)) oldest = data.start
      }
      processed++
      if (processed <= 5 || processed % 10 === 0) progress({ processed, usable: games.length, oldest })
      finish()
    }
    worker.onerror = () => reject(new Error('The game analysis worker stopped. Try again.'))
    signal.addEventListener('abort', () => {
      if (signal.reason === 'use-results' && games.length) finish('Analysis stopped early.')
      else reject(signal.reason)
    }, { once: true })
    const until = query.older ? Date.now() - 90 * 86400000 : undefined
    const options = limit === 'all' ? { speed, all: true, until } : { speed, limit, until }
    const source = demo ? snapshot(stream.signal).then(list => list.forEach(enqueue))
      : request<number>('archive', player, JSON.stringify(options), stream.signal, line => enqueue(JSON.parse(line)))
    source.then(() => { done = true; finish() }, err => {
      if (limit !== 'all' || !received) return reject(err)
      interrupted = (err as Error).message
      done = true
      finish()
    })
  }).finally(() => {
    stream.abort()
    worker.terminate()
  })
}
