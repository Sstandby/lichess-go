<p align="center">
  <img src="docs/assets/banner.svg" alt="lichess-go — Go client for the Lichess API">
</p>

<p align="center">
  <a href="https://pkg.go.dev/github.com/Sstandby/lichess-go"><img src="https://pkg.go.dev/badge/github.com/Sstandby/lichess-go.svg" alt="Go Reference"></a>
  <a href="https://github.com/Sstandby/lichess-go/actions/workflows/ci.yml"><img src="https://github.com/Sstandby/lichess-go/actions/workflows/ci.yml/badge.svg?branch=main" alt="Go tests"></a>
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> ·
  <a href="api/operations.md"><strong>API</strong></a> ·
  <a href="#examples"><strong>Examples</strong></a> ·
  <a href="#authentication"><strong>Auth</strong></a> ·
  <a href="https://github.com/Sstandby/lichess-go/releases"><strong>Releases</strong></a>
</p>

**lichess-go** is a typed Go client for the [Lichess API](https://lichess.org/api).
Its 24 services cover all 192 operations in [API reference 2.0.187](api/README.md),
from player profiles and game exports to live bot moves. The SDK uses only the
Go standard library at runtime.

## Quick start

Use **Go 1.23 or later**. In a new directory, run `go mod init example.com/puzzle`
first. Inside an existing module, install the client directly.

```sh
go get github.com/Sstandby/lichess-go@v0.1.0
```

Save this as `main.go` and run `go run main.go` to print today's puzzle link and
rating. This public endpoint works without a token.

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

## Examples

Try the [interactive examples locally](site/README.md) to search Lichess TV
by opening moves, look up a player, solve today's puzzle or recommend
practice from recent games. The playground runs the Go client in your
browser without a token.

| Task | Start with | Example or guide |
| --- | --- | --- |
| Find ongoing games by their opening moves | [`TV.Games`](api/operations.md#tv) | [Match a sequence of SAN moves](examples/opening/search.go) |
| Find wins against titled players | [`Games.ByUser`](api/operations.md#games) | [Scan and resume a game archive](examples/titledwins/scan.go) |
| Suggest a puzzle from recent games | [`Games.ByUser`](api/operations.md#games) · [`Puzzles.Next`](api/operations.md#puzzles) | [Rank training themes](examples/practice/review.go) |
| Show a player's rating in Discord | [`Users.Get`](api/operations.md#users) | [Format a profile reply](examples/discord/main.go) |
| Serve a signed-in user's profile | [`Account.Me`](api/operations.md#account) | [HTTP handler](examples/web/profile.go) |
| Listen for challenges and moves | [`Bot.Events`](api/operations.md#bot) · [`Bot.StreamGame`](api/operations.md#bot) | [Run the read-only bot](docs/streaming.md#a-bots-event-loop) |
| Export games as NDJSON or PGN | [`Games.ByUser`](api/operations.md#games) | [Stream a game archive](docs/streaming.md) |
| Sign in with Lichess | [`OAuth.Begin`](oauth.go) | [Authorization code flow with PKCE](docs/authentication.md#browser-sign-in) |

The [method index](api/operations.md) lists endpoint paths, response formats
and OAuth scopes. To try a profile lookup without cloning this repository, run

```sh
go run github.com/Sstandby/lichess-go/examples/discord@v0.1.0 thibault
```

## Authentication

For a personal script, create a [Lichess token](https://lichess.org/account/oauth/token)
with the scopes you need and set `LICHESS_TOKEN` in your environment.
This helper uses the `os` and `errors` packages in addition to the quick start imports.

```go
func myProfile(ctx context.Context, base *lichess.Client) (*lichess.UserExtended, error) {
	token := os.Getenv("LICHESS_TOKEN")
	if token == "" {
		return nil, errors.New("set LICHESS_TOKEN to read your profile")
	}
	client, err := base.ForToken(token)
	if err != nil {
		return nil, err
	}
	return client.Account.Me(ctx)
}
```

For a web app, use [OAuth with PKCE](docs/authentication.md#browser-sign-in)
and pass each user's token to `base.ForToken`. The [bot example](examples/bot)
also reads `.env` from its working directory.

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

Use `lichess.Ptr(false)` or `lichess.Ptr(int64(0))` to send an explicit value
for an optional field. For a PGN download, call `Games.ByUserPGN` and close
the returned reader when you're done. See [streaming games and events](docs/streaming.md)
for live feeds, cancellation and reconnecting.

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

## License

The original code in lichess-go is available under the [MIT License](LICENSE).
The bundled [Lichess OpenAPI specification](api/README.md) retains its
[AGPL-3.0-or-later license](api/AGPL-3.0.txt).
The examples site uses [Gioco chess pieces](site/public/pieces/gioco/README.txt)
by sadsnake1 under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
