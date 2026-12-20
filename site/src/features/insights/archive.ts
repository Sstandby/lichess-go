import { request } from '../../lichess/client'
import type { Summary } from './summary'
import type { ExportGame } from './game'
import sampleURL from './thibault.json.gz?url'

export interface Query {
  player: string
  speed: string
  limit: number
  demo?: boolean
  older?: boolean
}

export const sample: Query = { player: 'thibault', speed: 'blitz', limit: 200, demo: true }
export interface Archive extends Query { games: Summary[], skipped: number }

async function snapshot(signal: AbortSignal) {
  const res = await fetch(sampleURL, { signal })
  if (!res.ok) throw new Error('Could not load the example games.')
  const bytes = new Uint8Array(await res.arrayBuffer())
  const blob = new Blob([bytes])
  const stream = bytes[0] === 0x1f ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream()
  return await new Response(stream).json() as ExportGame[]
}

export function loadArchive(query: Query, signal: AbortSignal, progress: (n: number) => void) {
  const { player, limit, speed, demo } = query
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  return new Promise<Archive>((resolve, reject) => {
    const games: Summary[] = []
    let received = 0, processed = 0, done = false
    function finish() {
      if (!done || processed < received) return
      if (!games.length) return reject(new Error(`No replayable ${speed} games found for ${player}. Try another time control.`))
      games.sort((a, b) => b.start - a.start)
      resolve({ ...query, games, skipped: received - games.length })
    }
    function enqueue(game: ExportGame) {
      if (signal.aborted) return
      received++
      worker.postMessage({ player, game })
    }
    worker.onmessage = ({ data }: MessageEvent<Summary | undefined>) => {
      if (data) games.push(data)
      progress(++processed)
      finish()
    }
    worker.onerror = () => reject(new Error('The game analysis worker stopped. Try again.'))
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    const until = query.older ? Date.now() - 90 * 86400000 : undefined
    const source = demo ? snapshot(signal).then(list => list.forEach(enqueue))
      : request<number>('archive', player, JSON.stringify({ speed, limit, until }), signal, line => enqueue(JSON.parse(line)))
    source.then(() => { done = true; finish() }, reject)
  }).finally(() => worker.terminate())
}
