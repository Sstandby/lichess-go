import { replay, type ExportGame } from './game.ts'

self.onmessage = ({ data }: MessageEvent<{ game: ExportGame, player: string }>) => {
  try {
    self.postMessage(replay(data.game, data.player))
  } catch {
    // One malformed score must not discard the rest of the archive.
    self.postMessage(undefined)
  }
}
