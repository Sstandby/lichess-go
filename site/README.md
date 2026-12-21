# Interactive examples

The playground runs the Go SDK in the browser. You can try it with a static
file server and an internet connection. You can explore the examples without
an account. Chess insights offers optional Lichess sign-in for live requests.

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

## Discover how you play chess

Open [Chess insights](https://sstandby.github.io/lichess-go/#insights) or
select **Insights** on a player's profile. The sample shows 200 real blitz
games played by thibault between September and December 2026. It is labeled
separately and never replaces a failed lookup.

Enter a username or paste a Lichess profile URL. Select a time control and
100, 200, 300 or 500 games, then choose **Analyze**. The report shows how
many games were usable and how many included evaluations.

### Analyze your entire history

Choose [All time controls and All games](https://sstandby.github.io/lichess-go/#insights?speed=all&limit=all)
and leave **Games older than 90 days** unchecked. For a complete blitz history,
choose **Blitz** and **All games**. The two controls work independently.
The [archive reader](../examples/insights/archive.go) requests finished
standard games, both rated and casual. It skips duplicates, variants and
games that cannot be replayed from the starting position.

The export starts with your newest games. Keep the tab open while the
counter and earliest date update. Large histories can take time and use
considerable browser memory. **Use results so far** stops the export and
keeps a report marked **Partial history**. Canceling with **×** discards it.
If the connection fails after games arrive, the report also shows a
partial history warning.

For a mixed archive, select a time control above the totals to see its
results separately. Each count shows the number of games in that time
control before filtering by opponent strength. Neither filter downloads
the archive again. Averages across time controls combine different rating
pools. Peer comparisons require one time control.

Some browsers receive a missing archive or authorization error from Lichess.
**Sign in with Lichess** starts an optional OAuth login without extra scopes.
The pending login uses session storage for the redirect and expires after ten
minutes. The resulting token stays in the current WebAssembly instance and
only applies to insights requests. **Disconnect Lichess** requests revocation.
Reloading clears the in-memory session. You can also manage connected apps
on [Lichess](https://lichess.org/account/security).

### Read the reports

- **Chess DNA** shows six tendencies. Expand a trait to see its formula and
  eligible games. **Save card** creates a PNG on your device.
- [Chess personality](https://sstandby.github.io/lichess-go/#insights?view=personality)
  shows which patterns qualified, how often they occurred and the threshold
  for each. Check your sacrifices to see how often they left you better or
  cost you winning chances. Save the illustrated card with your results.
- [Brilliant moves](https://sstandby.github.io/lichess-go/#insights?view=brilliants)
  lets you filter sacrifices by outcome, replay them and compare your
  decisions with Stockfish’s top choices.
- [Weaknesses](https://sstandby.github.io/lichess-go/#insights?view=weaknesses)
  groups openings and variations by color, highlights recurring problems
  and links each finding to your games.
- **Opening DNA** follows exact moves from the starting position. Choose
  a side and follow the branches. Compare a position with peers or masters,
  practice a continuation or send the moves to **Opening finder** to search
  Lichess TV. Explorer requests send the selected position to Lichess.
- **Turning points** groups losses and links to the critical move. All scores
  use the selected player's perspective. A three-pawn lead or forced mate
  counts as a winning position. Missing analysis stays unknown.
- **Tilt detector** compares sessions, losing streaks and breaks. A session
  resets after 30 minutes. The report measures behavior and cannot infer mood.
- **Piece heatmap** compares destinations with Lichess players rated
  1950–2050. Select a square on either board. The other modes show the
  final move of each piece type or where the opponent captured it.
- **Time management** overlays clock history with evaluations. Use the slider
  to inspect a turn and open that move on Lichess.
- **Your nemesis** groups observed opponent moves. Categories can overlap.
- **GM match** compares move frequencies with ten grandmasters from the
  December 2024 World Rapid and Blitz broadcasts. The first percentage is
  the selected player’s frequency and the second is the grandmaster’s.
  Checks and captures use the average share of moves per game. The other
  rows use the share of games. Strength is excluded.
- **Progress** compares the recent and earlier halves of an **All games**
  report. For a fixed limit it compares two consecutive groups of up to
  100 games each.

### Find a weakness to work on

Select **Weaknesses** and choose a color. **Openings** groups games by
the family name before the first colon. **Variations** uses the full
Lichess opening name and ECO code. **Move orders** matches the moves
from the initial position through the opponent’s chosen turn. It works
even when the export has no opening names.

A win scores one point and a draw scores half. Four wins and two draws in
ten games give a score of 50%. The difference in percentage points compares
that score with all your selected games as the same color. An opening goes
on the review list after at least three games and two losses if your score
is below 50% or at least five percentage points below your average for that
color. Groups are ranked by total points short of the higher of 50% and
your average. Choose **Any size** to include small samples and other results.

Select a row to see an example. **Practice reply** starts from the position
on the board when it’s your turn. **View games** puts losses first and
opens each game at the first recorded opening error or the example depth.
A low final score can reflect mistakes made later. The separate opening
error count only uses games with evaluations or judgments in that phase.

Expand **Recurring problems** to inspect mistakes by phase, tactical
replies, missed wins, lost equal endgames and clock problems. Each row
needs at least two affected games and counts each game once. A game can
contribute to several rows. Checked sacrifices also appear here when
multiple games contain a sacrifice marked **??**.

**Difficult matchups** compares results by opponent style, rating gap and
time control against your overall score in the current selection. It uses
the same minimums as the opening review and excludes groups covering every
game. Try **Within 100 points** to narrow the range of opponent ratings.

### Find your brilliant moves

Choose **Check move** for one position or **Scan all** for every candidate
in the selected games. The first scan loads Stockfish 19 Lite. It runs
locally, one position at a time, including games without prior analysis.
**Stop scan** keeps finished checks. To continue, select **Scan remaining**.
Switching reports stops the scan. Results survive report and filter changes
until you start a new archive or reload the page.

The [Lichess move analysis format](https://github.com/lichess-org/api/blob/master/doc/specs/schemas/GameMoveAnalysis.yaml)
supplies evaluations and error annotations. The playground assigns its own
**!!** mark using these rules.

1. The opponent captures the moved piece on its destination on the next
   turn. The player still gives up at least two points of material after
   their next move. Declined sacrifices are outside this search.
2. At depth 14, Stockfish ranks the played move first with an evaluation
   of at least −0.50 from the player's side. There must be an alternative,
   and the first move must lead it by at least 0.80. A forced mate for
   the player outranks a numerical score.
3. The alternative cannot also force mate for the player or score +3.00 or
   higher. A different engine or search depth can change the result.

Select **Brilliant** to see the confirmed moves. **Played** replays the game
with the score your move gets against the best defense. Compare **Best**
and **Next best** to see the alternatives. If your move falls outside
those lines, Stockfish evaluates it separately. Select **Defense** to
replay the engine's reply or **Open game** to visit the position on Lichess.

### What your sacrifices say about your style

In **Chess personality**, choose **Check sacrifices**, then **Scan all**.
Each accepted sacrifice counts once, including multiple sacrifices in the
same game. A partial scan shows rates for the checked moves. Both special
styles require a complete scan of at least eight sacrifices in the current
selection. Changing the filters recalculates the rates.

| Style | Minimum share | What counts |
| --- | --- | --- |
| **Sons of Tal** | 25% | The sacrifice leaves you at +1.00 or better or forces mate for you, without a blunder. |
| **The Blunderfather** | 50% | The sacrifice costs at least 20 percentage points in estimated winning chances compared with the best move. |

For example, two favorable sacrifices out of eight earn **Sons of Tal**.
If four of the eight were blunders, **The Blunderfather** takes priority.
Otherwise, when neither threshold is reached, the base style stays in place.

The **Advantage** and **Blunders** filters show the moves behind those rates.
We use the [Lichess Win% formula](https://lichess.org/page/accuracy) for
centipawn scores and 100% or 0% for forced mates. The thresholds and labels
belong to lichess-go. A brilliant sacrifice can save a draw, and an advantage
can survive a move that Stockfish ranks second. The game result has no
effect on either rate.

### Train from your games

**Blind spots** finds mistakes and possible tactical themes in the replies.
The tags describe patterns such as a knight fork, a pin or a loose piece.
They do not establish that a particular tactic was forced. Select a piece
and its destination to compare your choice with the game and the engine.
When a suggestion is missing, **Ask Stockfish** loads a separate local
worker and searches to depth 14. Matching its top choice lengthens the
review interval. Other choices return in ten minutes.

**Predict a move** starts with an older position and reveals the continuation
after you play. The different-choice rate uses your latest attempt on each
position. The two training reports store attempts and scheduled review
positions in local browser storage, separately by player, speed, opponent
filter and sample. Clear site data to remove those records.

These are descriptive statistics. Small samples and selective engine
analysis can change the results substantially. The public reference games
come from the [Lichess open database](https://database.lichess.org/).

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

The optional engine runs the unmodified single-threaded Lite build of
[Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2).
The build copies its worker, WebAssembly binary and GPLv3 license. The SDK
does not depend on Stockfish.
