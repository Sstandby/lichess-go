import { summarize } from './summary.ts'
import { replay, type ExportGame } from './game.ts'

self.onmessage = ({ data }: MessageEvent<{ game: ExportGame, player: string }>) => {
  try {
    const game = replay(data.game, data.player)
    self.postMessage(game && summarize(game))
  } catch {
    // One malformed score must not discard the rest of the archive.
    self.postMessage(undefined)
  }
}
