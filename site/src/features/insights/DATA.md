# Chess insights data

The [Lichess open database](https://database.lichess.org/) publishes games
under CC0. These snapshots are optional reference material. A live lookup
never substitutes the sample for the requested player.

- `thibault.json.gz` contains 200 finished public blitz games, September 19
  to December 18, 2026. It preserves moves, clocks and existing evaluations.
  To prepare a new sample, pipe the NDJSON output of `Games.ByUser` for
  `thibault` (blitz, 200 games, with clocks, opening, division, moves and
  evaluations) to `node scripts/sample.ts` in `site`.
- `masters.json` contains aggregate move frequencies from the
  [December 2024 broadcasts](https://database.lichess.org/broadcast/lichess_db_broadcast_2024-12.pgn.zst).
  The reference players played in the World Rapid and Blitz Championships.
  Each player contributes only their own moves. The reference combines both
  formats and never uses ratings or results in the similarity score.
- `peers.json` uses the first 64 MiB of the compressed
  [January 2025 rated archive](https://database.lichess.org/standard/lichess_db_standard_rated_2025-01.pgn.zst).
  It samples at most 250 distinct players per speed, taking one game per
  player rated 1950–2050. Both colors are included. This is a convenience
  sample, not a population estimate. Small cohorts are especially noisy.

Run `zstd -dc masters.pgn.zst | node scripts/benchmarks.ts masters` and
`head -c 67108864 rated.pgn.zst | zstd -dc | node scripts/benchmarks.ts peers`
from `site` to rebuild the two references. The truncated stream ends with a
zstd warning. Only complete, replayable scores with at least five personal
moves are used. Reference generation is separate from the web build.
