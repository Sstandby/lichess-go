export interface Line {
  score: number
  unit: 'cp' | 'mate'
  moves: string[]
}

export const depth = 14

export function parseLine(message: string) {
  const match = message.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)$/)
  if (!match || Number(match[1]) !== depth || /\b(?:upperbound|lowerbound)\b/.test(message)) return
  const moves = match[5].trim().split(/\s+/).slice(0, 8)
  if (!moves.every(m => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))) return
  const line: Line = { unit: match[3] as Line['unit'], score: Number(match[4]), moves }
  return { index: Number(match[2]) - 1, line }
}

function search(worker: Worker, fen: string, mode: 'single' | 'multiple' | 'next', signal: AbortSignal) {
  return new Promise<Line[]>((resolve, reject) => {
    signal.throwIfAborted()
    const lines: Line[] = []
    const timer = setTimeout(() => finish(new Error('Stockfish timed out. Try again.')), 30000)
    function abort() { finish(signal.reason) }
    function finish(error?: Error) {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      worker.onmessage = worker.onerror = null
      if (error) reject(error)
      else resolve(lines)
    }
    signal.addEventListener('abort', abort, { once: true })
    function reset() {
      worker.postMessage('ucinewgame')
      worker.postMessage('isready')
    }
    worker.onerror = () => finish(new Error('Could not load Stockfish.'))
    worker.onmessage = ({ data }: MessageEvent<string>) => {
      if (data === 'uciok') {
        if (mode === 'multiple') worker.postMessage('setoption name MultiPV value 2')
        reset()
      } else if (data === 'readyok') {
        worker.postMessage('position fen ' + fen)
        worker.postMessage('go depth ' + depth)
      } else if (data.startsWith('bestmove ')) {
        if (!lines[0] || lines[0].moves[0] !== data.split(' ')[1])
          return finish(new Error('Stockfish returned an incomplete analysis. Try again.'))
        finish()
      } else if (data.startsWith('info depth ')) {
        const record = parseLine(data)
        if (record) lines[record.index] = record.line
      }
    }
    if (mode === 'next') reset()
    else worker.postMessage('uci')
  })
}

export async function* analyzePositions(positions: Iterable<string>, signal: AbortSignal, multiple = true) {
  signal.throwIfAborted()
  const worker = new Worker('./stockfish/stockfish-19-lite-single.js')
  try {
    let mode: 'single' | 'multiple' | 'next' = multiple ? 'multiple' : 'single'
    for (const fen of positions) {
      yield await search(worker, fen, mode, signal)
      mode = 'next'
    }
  } finally {
    worker.terminate()
  }
}

export async function bestMove(fen: string, signal: AbortSignal) {
  for await (const lines of analyzePositions([fen], signal, false)) return lines[0].moves[0]
  throw new Error('Missing position.')
}
