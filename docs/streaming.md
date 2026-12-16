# Streaming games and events

[README](../README.md) · [Games](../api/operations.md#games) · [Board](../api/operations.md#board) · [Bot](../api/operations.md#bot)

## Game archives

Choose the method that matches how you plan to use the games.

| Method | Result | Typical use |
| --- | --- | --- |
| `Games.Export` | `*lichess.GameJSON` | Inspect one game |
| `Games.ByUser` | `*lichess.Stream[lichess.GameJSON]` | Analyze games incrementally |
| `Games.ByUserPGN` | `io.ReadCloser` | Save an archive to disk |
| `Games.StreamMoves` | `*lichess.Stream[lichess.MoveStreamEntry]` | Follow changes to a single game |

The [README example](../README.md#read-games-as-they-arrive) shows how to
iterate over NDJSON. For PGN, copy the response directly to a writer.

```go
func saveGames(ctx context.Context, client *lichess.Client, dst io.Writer, username string) error {
    body, err := client.Games.ByUserPGN(ctx, username, &lichess.GamesByUserOptions{
        Max: lichess.Ptr(int64(100)),
    })
    if err != nil {
        return err
    }
    defer body.Close()
    _, err = io.Copy(dst, body)
    return err
}
```

For a study, `Studies.Headers` lets you check `Last-Modified` before downloading
all chapters through `Studies.ExportPGN`.

## Stream lifetime

`All()` returns a single-use iterator. It closes the response on completion,
on a read error or when the loop exits early. If you call `Next()` directly,
defer `Close()` after opening the stream. A normal end returns `io.EOF`.
Read from one goroutine at a time. Another goroutine can call `Close()` to
interrupt a blocked read.

The reader skips blank keepalives and limits each NDJSON line to 16 MiB.
A malformed record ends the stream and reports its line number.
Cancel the request context to stop a feed that may stay open indefinitely.

## A bot's event loop

The [bot example](../examples/bot/main.go) reads events for an existing bot.
Run it from the repository root. If you already export `LICHESS_TOKEN`, you
can skip the file setup.

1. Copy [`.env.example`](../.env.example) to `.env` if the file does not exist.
2. Set `LICHESS_TOKEN` in `.env` to a [bot account token](https://lichess.org/account/oauth/token/create?scopes%5B%5D=bot:play)
   with the `bot:play` scope. Git ignores `.env`. Keep the template free of secrets.
3. Choose one of the commands below.

```sh
go run ./examples/bot
LICHESS_GAME_ID=abcdefgh go run ./examples/bot
```

Replace `abcdefgh` with a game the account is playing. The first command opens
the global event stream. Opening another global stream with the same token
disconnects the previous consumer. The second follows a single game. Press
Ctrl+C to cancel either command.

The bot reads `.env` from its working directory at startup. You can also set
`LICHESS_GAME_ID` there. Each environment variable takes precedence over its
file value, even when empty. To switch accounts, update the token, unset any
old `LICHESS_TOKEN` in your shell and restart the example.

Switch on `event.Data` to handle each message. For example,
`*lichess.GameStartEvent` carries the new game ID. A game stream starts with
`*lichess.GameFullEvent`, followed by updates such as `*lichess.GameStateEvent`.
Unknown event types keep their original payload as `json.RawMessage`.

> [!WARNING]
> `Bot.UpgradeAccount` permanently converts a Lichess account into a bot.
> The example only reads events and never calls this method.

## Seeks and challenges

- Open `Board.Events` before a real-time `Board.Seek` so you can catch an immediate
  match. Closing the seek response cancels the search.
- `Board.SeekCorrespondence` returns an ID. The seek remains active on Lichess
  after the request completes.
- `Challenges.CreateStream` keeps a challenge alive and reports its outcome
  through `ChallengeUpdate.Done`.

The application owns reconnection and deduplication. When reconnecting,
reconcile the current game state before deciding whether to submit a move.
