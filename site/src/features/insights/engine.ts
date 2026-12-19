export function bestMove(fen: string, signal: AbortSignal) {
  const worker = new Worker('./stockfish/stockfish-19-lite-single.js')
  const timeout = AbortSignal.timeout(30000)
  const stop = AbortSignal.any([signal, timeout])
  return new Promise<string>((resolve, reject) => {
    stop.throwIfAborted()
    stop.addEventListener('abort', () => reject(stop.reason), { once: true })
    worker.onerror = () => reject(new Error('Could not load Stockfish.'))
    worker.onmessage = ({ data }: MessageEvent<string>) => {
      if (data === 'uciok') {
        worker.postMessage('position fen ' + fen)
        worker.postMessage('go depth 14')
      }
      if (data.startsWith('bestmove ')) resolve(data.split(' ')[1])
    }
    worker.postMessage('uci')
  }).finally(() => worker.terminate())
}
