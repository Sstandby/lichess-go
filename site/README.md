# Interactive examples

The playground runs the Go SDK in the browser. You can try it with a static
file server and an internet connection. The site needs no account or token.

## Read the documentation

Start with the [Go quick start](https://sstandby.github.io/lichess-go/#docs)
or open the [API reference](https://sstandby.github.io/lichess-go/#api).
Each method has a stable link such as [Games.ByUser](https://sstandby.github.io/lichess-go/#api/Games.ByUser).
Use the service list or filter by method name, request path, operation ID,
response format or OAuth scope.

The guides use the repository Markdown files. Edit the original guide and
check the matching page in the preview. The build reads the method index
and Go declarations before Vite starts. Restart Vite after regenerating
the SDK to refresh the reference.

## Run locally

Install Go 1.23 or later and Node.js 24 or later. From this directory, run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Restart the command after changing Go code.
The build uses the WebAssembly runtime from the same Go toolchain that
compiles [the browser entry point](cmd/playground/main.go).

## Search the examples

Press Ctrl+K, Command+K or `/` to open the command menu. Search by guide, example,
Go method, operation ID or endpoint path. Use the arrow keys and Enter to
open the selected result. Escape returns to the current page. Method links
come from the [API reference](https://sstandby.github.io/lichess-go/#api).

## Look up a player

**Player lookup** opens with `DrNykterstein`. Enter a username, an @handle
or a Lichess profile URL to change players. Select a format to see its
rating history. The most played format appears first. A question mark
indicates a provisional rating.

The chart spaces rated days evenly. **Last 30** and **Last 90** count days
with a recorded rating. The change and peak refer to the selected range.
Hover, tap or use the arrow keys to inspect a point. Home and End jump to
the first and last dates. The win rate covers all completed games across
formats and stays the same when you change the range.

[Public rating history](https://lichess.org/api#tag/Users/operation/apiUserRatingHistory)
depends on the Lichess cache. If the API returns an empty history for
`DrNykterstein`, the example labels and displays a
[snapshot](src/features/player/drnykterstein-2026-12-16.json) of the
[public response](https://lichess.org/api/user/DrNykterstein/rating-history)
saved on December 16, 2026. Other profiles show games by format when
rating history is unavailable.

### Wins against titled players

The [archive scanner](../examples/titledwins/scan.go) starts with the latest
100 finished games. **Scan full history** continues from the oldest game
already checked. You can pause and resume while the profile stays open.
Changing players, navigating away or reloading discards the scan.
Large archives can take a long time. [Lichess throttles anonymous exports](https://lichess.org/api#tag/Games/operation/apiGamesUser)
to at most 25 games per second.

The total counts distinct titled accounts separately from games won. The
scanner includes rated and casual games across variants, including wins over
Lichess Masters (LM). Bots and opponents without a title in the export are
excluded. Titles reflect the export and may differ from the title held at
game time. Select a title in the chart legend to filter the opponents.
Expand **Games**, then select a row to replay the win on Lichess from the
winner's side. If the export fails, the profile and rating charts remain
available. Choose **Retry** or **Resume scan** to continue.

## Solve the daily puzzle

**Daily puzzle** opens today's position from the side to move. Select a
piece and a destination. The board plays the reply after a correct move.
Use **Hint** to highlight the piece, **Solution** to review the line and
**Try again** to restart. Attempts stay in the browser. Use **Solve on
Lichess** to play on your account.

### Recommend a puzzle

Open **For a player** or select **Practice** on a profile. Enter a handle
or Lichess profile URL, choose the last 10, 20, 50 or 100 finished games,
then select **Recommend a puzzle**. **Copy link** copies the public
Lichess puzzle URL for sharing.

The [review](../examples/practice/review.go) checks the latest games
in order and uses standard chess from the normal starting position.
The counts show the sample size, eligible standard games and games with
move analysis. The browser runs no engine and requests no new analysis.

Each game contributes at most one [training signal](../examples/practice/signals.go).
A missed mate in one takes priority. Otherwise, the review takes the
player's most serious annotated error with a known game phase. If neither
is available, a checkmate loss suggests defense, and a resignation loss
can suggest the phase where the game ended. These results provide weaker
evidence. Games without a usable signal contribute no vote.

The most frequent theme wins. Ties favor the most recent example. Expand
**Why this theme?** to inspect the games and moves. Choose a different
bar or **Another puzzle** to request [a puzzle by theme](https://lichess.org/api#tag/Puzzles/operation/apiPuzzleNext)
without downloading the archive again. Difficulty follows Lichess's
anonymous defaults. If the sample has no usable signals, try more games.

## Try an opening

Paste `1. e4 c5 2. Nf3 d6` into **PGN moves**, select a time control and
choose **Search games**. You can also press Ctrl+Enter or Command+Enter.
Use the arrows below the board to inspect earlier positions. The search
always uses the entire line in the editor.

[chess.js](https://jhlywa.github.io/chess.js/) validates one standard game
from the starting position and reads its main line. Comments and side
variations stay in the browser. [Find](../examples/opening/search.go)
compares the moves in their original order, so a transposition does not match.

[Lichess TV](https://lichess.org/api#tag/TV/operation/tvChannelGames) returns
up to 30 games per channel. **All** checks Bullet, Blitz, Rapid and Classical
in sequence. The count includes unique ongoing standard games with published
moves. A search is a snapshot. Other games may be playing the same line, and
the latest moves may be delayed.

## Project structure

[Vite](https://vite.dev/) builds a static site. [main.tsx](src/main.tsx)
mounts the Preact app. The browser loads the Go WebAssembly module on the
first API request and reuses the client across screens.

| Directory | What lives here |
| --- | --- |
| [src/app](src/app/) | Page layout, routes, theme, example catalog and Go code viewer |
| [src/app/navigation](src/app/navigation/) | Sidebar, command menu and API reference search |
| [src/features/docs](src/features/docs/) | Guide rendering, section links, Go quick start and examples |
| [src/features/reference](src/features/reference/) | SDK services, method filters and typed arguments |
| [scripts/reference.ts](scripts/reference.ts) | Checks method links and creates the site’s reference index |
| [src/features](src/features/) | Opening finder, player lookup and daily puzzle, each with its own screen, typed API calls and unit tests |
| [src/board](src/board/) | Chessboard and playback controls shared by openings and puzzles |
| [src/lichess](src/lichess/) | WebAssembly loading and communication with the Go runtime |
| [cmd/playground](cmd/playground/) | Public SDK calls exposed to the browser |
| [tests](tests/) | Playwright flows that run the compiled SDK against intercepted responses under `/lichess-go/` |

## Add an example

The [example catalog](src/app/examples.ts) drives the sidebar, command menu,
hash routes and code viewer. Each entry has a unique `id`, a name, a description,
search keywords, an icon and a Go source file imported with `?raw`.

For an interactive example, follow [Opening finder](src/features/opening/).

1. Expose the public operation in [Go](cmd/playground/main.go) and add its
   name to [the browser client](src/lichess/client.ts).
2. Create `src/features/<name>/`. Keep the screen, its `api.ts`, styles and
   logic together. Put each `*.test.ts` beside the code it covers.
3. Register the screen as `Content` in the catalog. Test the flow in
   [Playwright](tests/) using a fixture for the Lichess response.

For an authenticated integration, add `instructions` with setup steps,
a command to run locally and related methods. Keep credentials out of browser
code, build variables and public files.

## Test and publish

```sh
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:browser
npm run preview
```

The [Examples site workflow](../.github/workflows/pages.yml) checks pushes
to `main` and pull requests. To publish a reviewed build, set the Pages
source to **GitHub Actions** and run **Examples site** manually on `main`.
Only `site/dist` is uploaded. The Go module and generated runtime are
rebuilt for each release.

## Credits

The [Gioco pieces](public/pieces/gioco/README.txt) by sadsnake1 are unmodified
copies of the [Lichess artwork](https://github.com/lichess-org/lila/tree/347ae4a24e764efe40ed436bf7df4f2c10cd2691/public/piece/gioco).
They are licensed under [CC BY-NC-SA 4.0](public/pieces/gioco/LICENSE.txt).
Use a different piece set or obtain permission for commercial use.
The build collects the SDK, Go runtime, font and library licenses in
`licenses.txt`.
