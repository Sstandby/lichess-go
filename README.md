<p align="center">
  <img src="docs/assets/banner.svg" alt="lichess-go — Go client for the Lichess API">
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> ·
  <a href="api/operations.md"><strong>API reference</strong></a> ·
  <a href="docs/authentication.md"><strong>Authentication</strong></a> ·
  <a href="docs/streaming.md"><strong>Streaming</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Contributing</strong></a>
</p>

Look up players, export games, or follow a bot's moves as they happen.
**lichess-go** covers all 192 operations in the [Lichess API specification](api/README.md)
through 24 services. It runs on **Go 1.23+** and uses only the standard library at runtime.

## Quick start

From a checkout, run a public profile lookup. You only need a username.

```sh
go run ./examples/discord thibault
```

To try the SDK in another Go module, point Go at your local checkout.
These commands assume the two directories are siblings.

```sh
go mod edit -replace=github.com/Sstandby/lichess-go=../lichess-go
go get github.com/Sstandby/lichess-go@v0.0.0
```

Here is a complete program that prints the daily puzzle link and its rating.

```go
package main

import (
    "context"
    "fmt"
    "log"
    "time"

    lichess "github.com/Sstandby/lichess-go"
)

func main() {
    client, err := lichess.NewClient(lichess.WithUserAgent("DailyPuzzleCLI"))
    if err != nil {
        log.Fatal(err)
    }

    ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
    defer cancel()

    daily, err := client.Puzzles.Daily(ctx)
    if err != nil {
        log.Fatal(err)
    }
    fmt.Println("https://lichess.org/training/" + daily.Puzzle.ID)
    fmt.Println("Rating", daily.Puzzle.Rating)
}
```

## Pick a service

| Task | Start with | Example or guide |
| --- | --- | --- |
| Show a player's rating in Discord | [`Users.Get`](api/operations.md#users) | [Format a profile reply](examples/discord/main.go) |
| Serve a signed-in user's profile | [`Account.Me`](api/operations.md#account) | [HTTP handler](examples/web/profile.go) |
| Listen for challenges and moves | [`Bot.Events`](api/operations.md#bot) | [Run the read-only bot](docs/streaming.md#a-bots-event-loop) |
| Export games as NDJSON or PGN | [`Games.ByUser`](api/operations.md#games) | [Stream a game archive](docs/streaming.md) |
| Sign in with Lichess | [`OAuth.Begin`](oauth.go) | [Authorization code flow with PKCE](docs/authentication.md#browser-sign-in) |

The [method index](api/operations.md) links directly to each Go declaration and lists the endpoint, response format and OAuth scopes.

## Read games as they arrive

`Games.ByUser` returns a typed stream. This loop reads at most ten games and
closes the connection even if you break out of the loop early.

```go
func printGames(ctx context.Context, client *lichess.Client, username string) error {
    games, err := client.Games.ByUser(ctx, username, &lichess.GamesByUserOptions{
        Max:    lichess.Ptr(int64(10)),
        Clocks: lichess.Ptr(false),
    })
    if err != nil {
        return err
    }
    for game, err := range games.All() {
        if err != nil {
            return err
        }
        fmt.Println(game.ID, game.Status)
    }
    return nil
}
```

Leave an option `nil` to use the server default. Use `lichess.Ptr(false)` or
`lichess.Ptr(int64(0))` to send an explicit value.

## Run in a service

- **Reuse the client.** Call `base.ForToken(token)` for each session to isolate
  credentials while sharing connections and rate limits.
- **Set deadlines.** Ordinary requests default to 30 seconds. Live streams
  follow the caller's context.
- **Handle backoff.** After HTTP 429, check `APIError.RetryAfter`. The client
  blocks further requests to that server during the cooldown and never
  retries a move or a message on your behalf.

See [timeouts, errors and rate limits](docs/operations.md) for handling failures
and running multiple replicas.

## Development

```sh
go test -race ./...
go vet ./...
```

The default suite runs offline. The [contributor guide](CONTRIBUTING.md)
covers the package layout, API generation and optional live account test.
