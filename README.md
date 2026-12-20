<p align="center">
  <img src="docs/assets/banner.svg" alt="lichess-go — Go client for the Lichess API">
</p>

<p align="center">
  <a href="https://pkg.go.dev/github.com/Sstandby/lichess-go"><img src="https://pkg.go.dev/badge/github.com/Sstandby/lichess-go.svg" alt="Go Reference"></a>
  <a href="https://github.com/Sstandby/lichess-go/actions/workflows/ci.yml"><img src="https://github.com/Sstandby/lichess-go/actions/workflows/ci.yml/badge.svg?branch=main" alt="Go tests"></a>
</p>

<p align="center">
  <a href="https://sstandby.github.io/lichess-go/#docs"><strong>Documentation</strong></a> ·
  <a href="https://sstandby.github.io/lichess-go/#api"><strong>API</strong></a> ·
  <a href="https://sstandby.github.io/lichess-go/#opening"><strong>Playground</strong></a> ·
  <a href="https://sstandby.github.io/lichess-go/#authentication"><strong>Auth</strong></a> ·
  <a href="https://github.com/Sstandby/lichess-go/releases"><strong>Releases</strong></a>
</p>

**lichess-go** is a typed Go client for the [Lichess API](https://lichess.org/api).
Its 24 services cover all 192 operations in [API reference 2.0.187](https://sstandby.github.io/lichess-go/#specification),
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

Try the [interactive examples](https://sstandby.github.io/lichess-go/#opening) to search Lichess TV
by opening moves, look up a player, solve today's puzzle or recommend
practice from recent games. [Chess insights](https://sstandby.github.io/lichess-go/#insights)
lets you explore a repertoire, review turning points and train on positions
from past games. Analyze recent games or [your entire standard chess history](https://sstandby.github.io/lichess-go/#playground/analyze-your-entire-history).
Explore your [chess personality](https://sstandby.github.io/lichess-go/#insights?view=personality)
or [review sacrifices with Stockfish](https://sstandby.github.io/lichess-go/#insights?view=brilliants).
Start with the included sample or sign in to Lichess if your browser needs
authorization to export games.

| Task | Start with | Example or guide |
| --- | --- | --- |
| Find ongoing games by their opening moves | [`TV.Games`](https://sstandby.github.io/lichess-go/#api/TV.Games) | [Match a sequence of SAN moves](https://sstandby.github.io/lichess-go/#opening) |
| Find wins against titled players | [`Games.ByUser`](https://sstandby.github.io/lichess-go/#api/Games.ByUser) | [Scan and resume a game archive](https://sstandby.github.io/lichess-go/#player) |
| Analyze a player's decisions | [`Games.ByUser`](https://sstandby.github.io/lichess-go/#api/Games.ByUser) | [Explore Chess insights](https://sstandby.github.io/lichess-go/#insights) |
| Suggest a puzzle from recent games | [`Games.ByUser`](https://sstandby.github.io/lichess-go/#api/Games.ByUser) · [`Puzzles.Next`](https://sstandby.github.io/lichess-go/#api/Puzzles.Next) | [Rank training themes](https://sstandby.github.io/lichess-go/#puzzle) |
| Show a player's rating in Discord | [`Users.Get`](https://sstandby.github.io/lichess-go/#api/Users.Get) | [Format a profile reply](https://sstandby.github.io/lichess-go/#discord) |
| Serve a signed-in user's profile | [`Account.Me`](https://sstandby.github.io/lichess-go/#api/Account.Me) | [HTTP handler](https://sstandby.github.io/lichess-go/#web) |
| Listen for challenges and moves | [`Bot.Events`](https://sstandby.github.io/lichess-go/#api/Bot.Events) · [`Bot.StreamGame`](https://sstandby.github.io/lichess-go/#api/Bot.StreamGame) | [Run the read-only bot](https://sstandby.github.io/lichess-go/#bot) |
| Export games as NDJSON or PGN | [`Games.ByUser`](https://sstandby.github.io/lichess-go/#api/Games.ByUser) | [Stream a game archive](https://sstandby.github.io/lichess-go/#streaming) |
| Sign in with Lichess | [`OAuth.Begin`](https://sstandby.github.io/lichess-go/#authentication/browser-sign-in) | [Authorization code flow with PKCE](https://sstandby.github.io/lichess-go/#authentication/browser-sign-in) |

The [method index](https://sstandby.github.io/lichess-go/#api) lists endpoint paths, response formats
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

For a web app, use [OAuth with PKCE](https://sstandby.github.io/lichess-go/#authentication/browser-sign-in)
and pass each user's token to `base.ForToken`. The [bot example](https://sstandby.github.io/lichess-go/#bot)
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
the returned reader when you're done. See [streaming games and events](https://sstandby.github.io/lichess-go/#streaming)
for live feeds, cancellation and reconnecting.

## Run in a service

- **Reuse the client.** Call `base.ForToken(token)` for each session to isolate
  credentials while sharing connections and rate limits.
- **Set deadlines.** Ordinary requests default to 30 seconds. Live streams
  follow the caller's context.
- **Handle backoff.** After HTTP 429, check `APIError.RetryAfter`. The client
  blocks further requests to that server during the cooldown and never
  retries a move or a message on your behalf.

See [timeouts, errors and rate limits](https://sstandby.github.io/lichess-go/#errors) for handling failures
and running multiple replicas.

## Development

```sh
go test -race ./...
go vet ./...
```

The default suite runs offline. The [contributor guide](https://sstandby.github.io/lichess-go/#contributing)
covers the package layout, API generation and optional live account test.

## License

The original code in lichess-go is available under the [MIT License](LICENSE).
The bundled [Lichess OpenAPI specification](https://sstandby.github.io/lichess-go/#specification) retains its
[AGPL-3.0-or-later license](api/AGPL-3.0.txt).
The examples site uses [Gioco chess pieces](site/public/pieces/gioco/README.txt)
by sadsnake1 under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
