# API reference

[Lichess 2.0.187](lichess.yaml) · 192 operations · 178 paths · 204 Go methods · 24 services

Select a method to open its Go definition. Hover over its link to see the OpenAPI operation ID. The scopes column lists the permissions named in the [Lichess specification](https://lichess.org/api). A dash means no scope is listed. The request may still require a token.

[Account](#account) · [Analysis](#analysis) · [Arena](#arena) · [Board](#board) · [Bot](#bot) · [Broadcasts](#broadcasts) · [BulkPairings](#bulkpairings) · [Challenges](#challenges) · [Explorer](#explorer) · [ExternalEngine](#externalengine) · [FIDE](#fide) · [Games](#games) · [Messaging](#messaging) · [OAuth](#oauth) · [Puzzles](#puzzles) · [Relations](#relations) · [Server](#server) · [Simuls](#simuls) · [Studies](#studies) · [Swiss](#swiss) · [TV](#tv) · [Tablebase](#tablebase) · [Teams](#teams) · [Users](#users)

## Account

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Email](../accounts_gen.go#L29 "accountEmail") | `GET /api/account/email` | JSON | `email:read` |
| [KidMode](../accounts_gen.go#L41 "accountKid") | `GET /api/account/kid` | JSON | `preference:read` |
| [Me](../accounts_gen.go#L17 "accountMe") | `GET /api/account` | JSON | — |
| [Preferences](../accounts_gen.go#L67 "account") | `GET /api/account/preferences` | JSON | `preference:read` |
| [SetKidMode](../accounts_gen.go#L53 "accountKidPost") | `POST /api/account/kid` | JSON | `preference:write` |

## Analysis

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [CloudEval](../analysis_gen.go#L20 "apiCloudEval") | `GET /api/cloud-eval` | JSON | — |

## Arena

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Create](../tournaments_gen.go#L27 "apiTournamentPost") | `POST /api/tournament` | JSON | `tournament:write` |
| [CreatedBy](../tournaments_gen.go#L287 "apiUserNameTournamentCreated") | `GET /api/user/{username}/tournament/created` | NDJSON | — |
| [Games](../tournaments_gen.go#L149 "gamesByTournament") | `GET /api/tournament/{id}/games` | NDJSON | — |
| [GamesPGN](../tournaments_gen.go#L175 "gamesByTournament") | `GET /api/tournament/{id}/games` | PGN | — |
| [Get](../tournaments_gen.go#L84 "tournament") | `GET /api/tournament/{id}` | JSON | — |
| [Join](../tournaments_gen.go#L200 "apiTournamentJoin") | `POST /api/tournament/{id}/join` | JSON | `tournament:write` |
| [List](../tournaments_gen.go#L15 "apiTournament") | `GET /api/tournament` | JSON | — |
| [PlayedBy](../tournaments_gen.go#L311 "apiUserNameTournamentPlayed") | `GET /api/user/{username}/tournament/played` | NDJSON | — |
| [Results](../tournaments_gen.go#L224 "resultsByTournament") | `GET /api/tournament/{id}/results` | NDJSON | — |
| [TeamBattle](../tournaments_gen.go#L63 "apiTournamentTeamBattlePost") | `POST /api/tournament/team-battle/{id}` | JSON | `tournament:write` |
| [Teams](../tournaments_gen.go#L242 "teamsByTournament") | `GET /api/tournament/{id}/teams` | JSON | — |
| [Terminate](../tournaments_gen.go#L255 "apiTournamentTerminate") | `POST /api/tournament/{id}/terminate` | JSON | `tournament:write` |
| [Update](../tournaments_gen.go#L101 "apiTournamentUpdate") | `POST /api/tournament/{id}` | JSON | `tournament:write` |
| [Withdraw](../tournaments_gen.go#L268 "apiTournamentWithdraw") | `POST /api/tournament/{id}/withdraw` | JSON | `tournament:write` |

## Board

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Abort](../play_gen.go#L30 "boardGameAbort") | `POST /api/board/game/{gameId}/abort` | JSON | `board:play` |
| [Berserk](../play_gen.go#L43 "boardGameBerserk") | `POST /api/board/game/{gameId}/berserk` | JSON | `board:play` |
| [Chat](../play_gen.go#L56 "boardGameChatGet") | `GET /api/board/game/{gameId}/chat` | JSON | `board:play` |
| [ClaimDraw](../play_gen.go#L86 "boardGameClaimDraw") | `POST /api/board/game/{gameId}/claim-draw` | JSON | `board:play` |
| [ClaimVictory](../play_gen.go#L99 "boardGameClaimVictory") | `POST /api/board/game/{gameId}/claim-victory` | JSON | `board:play` |
| [Draw](../play_gen.go#L112 "boardGameDraw") | `POST /api/board/game/{gameId}/draw/{accept}` | JSON | `board:play` |
| [Events](../play_gen.go#L216 "apiStreamEvent") | `GET /api/stream/event` | NDJSON | `challenge:read`, `bot:play`, `board:play` |
| [Move](../play_gen.go#L129 "boardGameMove") | `POST /api/board/game/{gameId}/move/{move}` | JSON | `board:play` |
| [Resign](../play_gen.go#L146 "boardGameResign") | `POST /api/board/game/{gameId}/resign` | JSON | `board:play` |
| [Seek](../play_gen.go#L173 "apiBoardSeek") | `POST /api/board/seek` | Live connection | `board:play` |
| [SeekCorrespondence](../play_gen.go#L194 "apiBoardSeek") | `POST /api/board/seek` | JSON | `board:play` |
| [SendChat](../play_gen.go#L69 "boardGameChatPost") | `POST /api/board/game/{gameId}/chat` | JSON | `board:play` |
| [StreamGame](../play_gen.go#L17 "boardGameStream") | `GET /api/board/game/stream/{gameId}` | NDJSON | `board:play` |
| [Takeback](../play_gen.go#L159 "boardGameTakeback") | `POST /api/board/game/{gameId}/takeback/{accept}` | JSON | `board:play` |

## Bot

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Abort](../play_gen.go#L257 "botGameAbort") | `POST /api/bot/game/{gameId}/abort` | JSON | `bot:play` |
| [Chat](../play_gen.go#L270 "botGameChatGet") | `GET /api/bot/game/{gameId}/chat` | JSON | `bot:play` |
| [ClaimDraw](../play_gen.go#L300 "botGameClaimDraw") | `POST /api/bot/game/{gameId}/claim-draw` | JSON | `bot:play` |
| [ClaimVictory](../play_gen.go#L313 "botGameClaimVictory") | `POST /api/bot/game/{gameId}/claim-victory` | JSON | `bot:play` |
| [Draw](../play_gen.go#L326 "botGameDraw") | `POST /api/bot/game/{gameId}/draw/{accept}` | JSON | `bot:play` |
| [Events](../play_gen.go#L408 "apiStreamEvent") | `GET /api/stream/event` | NDJSON | `challenge:read`, `bot:play`, `board:play` |
| [Move](../play_gen.go#L343 "botGameMove") | `POST /api/bot/game/{gameId}/move/{move}` | JSON | `bot:play` |
| [Online](../play_gen.go#L391 "apiBotOnline") | `GET /api/bot/online` | NDJSON | — |
| [Resign](../play_gen.go#L360 "botGameResign") | `POST /api/bot/game/{gameId}/resign` | JSON | `bot:play` |
| [SendChat](../play_gen.go#L283 "botGameChat") | `POST /api/bot/game/{gameId}/chat` | JSON | `bot:play` |
| [StreamGame](../play_gen.go#L244 "botGameStream") | `GET /api/bot/game/stream/{gameId}` | NDJSON | `bot:play` |
| [Takeback](../play_gen.go#L373 "botGameTakeback") | `POST /api/bot/game/{gameId}/takeback/{accept}` | JSON | `bot:play` |
| [UpgradeAccount](../play_gen.go#L231 "botAccountUpgrade") | `POST /api/bot/account/upgrade` | JSON | `bot:play` |

## Broadcasts

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [AllRoundsPGN](../broadcasts_gen.go#L201 "broadcastAllRoundsPgn") | `GET /api/broadcast/{broadcastTournamentId}.pgn` | PGN | `study:read` |
| [ByUser](../broadcasts_gen.go#L47 "broadcastsByUser") | `GET /api/broadcast/by/{username}` | JSON | `study:read` |
| [Create](../broadcasts_gen.go#L304 "broadcastTourCreate") | `POST /broadcast/new` | JSON | `study:write` |
| [CreateRound](../broadcasts_gen.go#L444 "broadcastRoundCreate") | `POST /broadcast/{broadcastTournamentId}/new` | JSON | `study:write` |
| [Get](../broadcasts_gen.go#L182 "broadcastTourGet") | `GET /api/broadcast/{broadcastTournamentId}` | JSON | `study:read` |
| [MyRounds](../broadcasts_gen.go#L70 "broadcastMyRoundsGet") | `GET /api/broadcast/my-rounds` | NDJSON | `study:read` |
| [Official](../broadcasts_gen.go#L24 "broadcastsOfficial") | `GET /api/broadcast` | NDJSON | — |
| [Player](../broadcasts_gen.go#L496 "broadcastPlayerGet") | `GET /broadcast/{broadcastTournamentId}/players/{playerId}` | JSON | — |
| [Players](../broadcasts_gen.go#L483 "broadcastPlayersGet") | `GET /broadcast/{broadcastTournamentId}/players` | JSON | — |
| [Push](../broadcasts_gen.go#L110 "broadcastPush") | `POST /api/broadcast/round/{broadcastRoundId}/push` | JSON | `study:write` |
| [ResetRound](../broadcasts_gen.go#L125 "broadcastRoundReset") | `POST /api/broadcast/round/{broadcastRoundId}/reset` | JSON | `study:write` |
| [Round](../broadcasts_gen.go#L219 "broadcastRoundGet") | `GET /api/broadcast/{broadcastTournamentSlug}/{broadcastRoundSlug}/{broadcastRoundId}` | JSON | `study:read` |
| [RoundPGN](../broadcasts_gen.go#L92 "broadcastRoundPgn") | `GET /api/broadcast/round/{broadcastRoundId}.pgn` | PGN | `study:read` |
| [Search](../broadcasts_gen.go#L143 "broadcastsSearch") | `GET /api/broadcast/search` | JSON | `study:read` |
| [StreamGroupPGN](../broadcasts_gen.go#L238 "broadcastStreamGroupPgn") | `GET /api/stream/broadcast/group/{broadcastGroupId}.pgn` | PGN | `study:read` |
| [StreamRoundPGN](../broadcasts_gen.go#L262 "broadcastStreamRoundPgn") | `GET /api/stream/broadcast/round/{broadcastRoundId}.pgn` | PGN | `study:read` |
| [StreamTourPGN](../broadcasts_gen.go#L286 "broadcastStreamTourPgn") | `GET /api/stream/broadcast/tour/{broadcastTourId}.pgn` | PGN | `study:read` |
| [TeamStandings](../broadcasts_gen.go#L509 "broadcastTeamLeaderboardGet") | `GET /broadcast/{broadcastTournamentId}/teams/standings` | JSON | — |
| [Top](../broadcasts_gen.go#L165 "broadcastsTop") | `GET /api/broadcast/top` | JSON | — |
| [Update](../broadcasts_gen.go#L397 "broadcastTourUpdate") | `POST /broadcast/{broadcastTournamentId}/edit` | JSON | `study:write` |
| [UpdateRound](../broadcasts_gen.go#L354 "broadcastRoundUpdate") | `POST /broadcast/round/{broadcastRoundId}/edit` | JSON | `study:write` |

## BulkPairings

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Create](../tournaments_gen.go#L344 "bulkPairingCreate") | `POST /api/bulk-pairing` | JSON | `challenge:bulk` |
| [Delete](../tournaments_gen.go#L369 "bulkPairingDelete") | `DELETE /api/bulk-pairing/{id}` | JSON | `challenge:bulk` |
| [Games](../tournaments_gen.go#L408 "bulkPairingIdGamesGet") | `GET /api/bulk-pairing/{id}/games` | NDJSON | `challenge:bulk` |
| [GamesPGN](../tournaments_gen.go#L434 "bulkPairingIdGamesGet") | `GET /api/bulk-pairing/{id}/games` | PGN | `challenge:bulk` |
| [Get](../tournaments_gen.go#L382 "bulkPairingGet") | `GET /api/bulk-pairing/{id}` | JSON | `challenge:bulk` |
| [List](../tournaments_gen.go#L332 "bulkPairingList") | `GET /api/bulk-pairing` | JSON | `challenge:bulk` |
| [StartClocks](../tournaments_gen.go#L459 "bulkPairingStartClocks") | `POST /api/bulk-pairing/{id}/start-clocks` | JSON | `challenge:bulk` |

## Challenges

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [AI](../play_gen.go#L435 "challengeAi") | `POST /api/challenge/ai` | JSON | `challenge:write`, `bot:play`, `board:play` |
| [Accept](../play_gen.go#L484 "challengeAccept") | `POST /api/challenge/{challengeId}/accept` | JSON | `challenge:write`, `bot:play`, `board:play` |
| [AddTime](../play_gen.go#L621 "roundAddTime") | `POST /api/round/{gameId}/add-time/{seconds}` | JSON | `challenge:write` |
| [AdminTokens](../play_gen.go#L634 "adminChallengeTokens") | `POST /api/token/admin-challenge` | JSON | `web:mod` |
| [Cancel](../play_gen.go#L505 "challengeCancel") | `POST /api/challenge/{challengeId}/cancel` | JSON | `challenge:write`, `bot:play`, `board:play` |
| [Create](../play_gen.go#L573 "challengeCreate") | `POST /api/challenge/{username}` | JSON | `challenge:write`, `bot:play`, `board:play` |
| [CreateStream](../play_gen.go#L597 "challengeCreate") | `POST /api/challenge/{username}` | NDJSON | `challenge:write`, `bot:play`, `board:play` |
| [Decline](../play_gen.go#L522 "challengeDecline") | `POST /api/challenge/{challengeId}/decline` | JSON | `challenge:write`, `bot:play`, `board:play` |
| [Get](../play_gen.go#L538 "challengeShow") | `GET /api/challenge/{challengeId}/show` | JSON | `challenge:read` |
| [List](../play_gen.go#L423 "challengeList") | `GET /api/challenge` | JSON | `challenge:read` |
| [Open](../play_gen.go#L456 "challengeOpen") | `POST /api/challenge/open` | JSON | — |
| [StartClocks](../play_gen.go#L555 "challengeStartClocks") | `POST /api/challenge/{gameId}/start-clocks` | JSON | `challenge:write` |

## Explorer

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Broadcasts](../analysis_gen.go#L57 "openingExplorerBroadcasts") | `GET /broadcasts` | JSON | — |
| [Lichess](../analysis_gen.go#L99 "openingExplorerLichess") | `GET /lichess` | JSON | — |
| [MasterGamePGN](../analysis_gen.go#L156 "openingExplorerMasterGame") | `GET /masters/pgn/{gameId}` | PGN | — |
| [Masters](../analysis_gen.go#L134 "openingExplorerMaster") | `GET /masters` | JSON | — |
| [Player](../analysis_gen.go#L182 "openingExplorerPlayer") | `GET /player` | NDJSON | — |

## ExternalEngine

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Acquire](../analysis_gen.go#L238 "apiExternalEngineAcquire") | `POST /api/external-engine/work` | JSON | — |
| [Analyse](../analysis_gen.go#L311 "apiExternalEngineAnalyse") | `POST /api/external-engine/{id}/analyse` | NDJSON | — |
| [Create](../analysis_gen.go#L223 "apiExternalEngineCreate") | `POST /api/external-engine` | JSON | `engine:write` |
| [Delete](../analysis_gen.go#L268 "apiExternalEngineDelete") | `DELETE /api/external-engine/{id}` | JSON | `engine:write` |
| [Get](../analysis_gen.go#L281 "apiExternalEngineGet") | `GET /api/external-engine/{id}` | JSON | `engine:read` |
| [List](../analysis_gen.go#L211 "apiExternalEngineList") | `GET /api/external-engine` | JSON | `engine:read` |
| [Submit](../analysis_gen.go#L253 "apiExternalEngineSubmit") | `POST /api/external-engine/work/{id}` | Empty | — |
| [Update](../analysis_gen.go#L294 "apiExternalEnginePut") | `PUT /api/external-engine/{id}` | JSON | `engine:write` |

## FIDE

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Player](../accounts_gen.go#L96 "fidePlayerGet") | `GET /api/fide/player/{playerId}` | JSON | — |
| [Ratings](../accounts_gen.go#L109 "fidePlayerRatings") | `GET /api/fide/player/{playerId}/ratings` | JSON | — |
| [Search](../accounts_gen.go#L82 "fidePlayerSearch") | `GET /api/fide/player` | JSON | — |

## Games

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [AddIDs](../games_gen.go#L377 "gamesByIdsAdd") | `POST /api/stream/games/{streamId}/add` | JSON | — |
| [Bookmark](../games_gen.go#L459 "bookmarkToggle") | `POST /bookmark/{gameId}` | Empty | `preference:write` |
| [Bookmarks](../games_gen.go#L134 "apiExportBookmarks") | `GET /api/games/export/bookmarks` | NDJSON | — |
| [BookmarksPGN](../games_gen.go#L164 "apiExportBookmarks") | `GET /api/games/export/bookmarks` | PGN | — |
| [ByUser](../games_gen.go#L232 "apiGamesUser") | `GET /api/games/user/{username}` | NDJSON | — |
| [ByUserPGN](../games_gen.go#L271 "apiGamesUser") | `GET /api/games/user/{username}` | PGN | — |
| [Chat](../games_gen.go#L37 "gameChatGet") | `GET /api/game/{gameId}/chat` | JSON | — |
| [Current](../games_gen.go#L404 "apiUserCurrentGame") | `GET /api/user/{username}/current-game` | JSON | — |
| [CurrentPGN](../games_gen.go#L430 "apiUserCurrentGame") | `GET /api/user/{username}/current-game` | PGN | — |
| [Export](../games_gen.go#L489 "gamePgn") | `GET /game/export/{gameId}` | JSON | — |
| [ExportByIDs](../games_gen.go#L63 "gamesExportIds") | `POST /api/games/export/_ids` | NDJSON | — |
| [ExportByIDsPGN](../games_gen.go#L90 "gamesExportIds") | `POST /api/games/export/_ids` | PGN | — |
| [ExportPGN](../games_gen.go#L516 "gamePgn") | `GET /game/export/{gameId}` | PGN | — |
| [Import](../games_gen.go#L309 "gameImport") | `POST /api/import` | JSON | — |
| [ImportedPGN](../games_gen.go#L194 "apiImportedGamesUser") | `GET /api/games/export/imports` | PGN | — |
| [Playing](../games_gen.go#L21 "apiAccountPlaying") | `GET /api/account/playing` | JSON | — |
| [StreamByIDs](../games_gen.go#L362 "gamesByIds") | `POST /api/stream/games/{streamId}` | NDJSON | — |
| [StreamByUsers](../games_gen.go#L343 "gamesByUsers") | `POST /api/stream/games-by-users` | NDJSON | — |
| [StreamMoves](../games_gen.go#L325 "streamGame") | `GET /api/stream/game/{id}` | NDJSON | — |

## Messaging

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Send](../accounts_gen.go#L125 "inboxUsername") | `POST /inbox/{username}` | JSON | `msg:write` |

## OAuth

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Authorize](../accounts_gen.go#L202 "oauth") | `GET /oauth` | HTML | — |
| [Revoke](../accounts_gen.go#L145 "apiTokenDelete") | `DELETE /api/token` | Empty | — |
| [TestTokens](../accounts_gen.go#L176 "tokenTest") | `POST /api/token/test` | JSON | — |
| [Token](../accounts_gen.go#L157 "apiToken") | `POST /api/token` | JSON | — |

## Puzzles

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Activity](../games_gen.go#L552 "apiPuzzleActivity") | `GET /api/puzzle/activity` | NDJSON | `puzzle:read` |
| [Batch](../games_gen.go#L576 "apiPuzzleBatchSelect") | `GET /api/puzzle/batch/{angle}` | JSON | `puzzle:read` |
| [CreateRace](../games_gen.go#L694 "racerPost") | `POST /api/racer` | JSON | `racer:write` |
| [Daily](../games_gen.go#L619 "apiPuzzleDaily") | `GET /api/puzzle/daily` | JSON | — |
| [Dashboard](../games_gen.go#L631 "apiPuzzleDashboard") | `GET /api/puzzle/dashboard/{days}` | JSON | `puzzle:read` |
| [Get](../games_gen.go#L681 "apiPuzzleId") | `GET /api/puzzle/{id}` | JSON | — |
| [Next](../games_gen.go#L650 "apiPuzzleNext") | `GET /api/puzzle/next` | JSON | `puzzle:read` |
| [Race](../games_gen.go#L706 "racerGet") | `GET /api/racer/{id}` | JSON | — |
| [Replay](../games_gen.go#L668 "apiPuzzleReplay") | `GET /api/puzzle/replay/{days}/{theme}` | JSON | `puzzle:read` |
| [Solve](../games_gen.go#L599 "apiPuzzleBatchSolve") | `POST /api/puzzle/batch/{angle}` | JSON | `puzzle:write` |
| [Storm](../games_gen.go#L723 "apiStormDashboard") | `GET /api/storm/dashboard/{username}` | JSON | — |

## Relations

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Block](../accounts_gen.go#L230 "blockUser") | `POST /api/rel/block/{username}` | JSON | `follow:write` |
| [Follow](../accounts_gen.go#L243 "followUser") | `POST /api/rel/follow/{username}` | JSON | `follow:write` |
| [Following](../accounts_gen.go#L257 "apiUserFollowing") | `GET /api/rel/following` | NDJSON | `follow:read` |
| [Unblock](../accounts_gen.go#L269 "unblockUser") | `POST /api/rel/unblock/{username}` | JSON | `follow:write` |
| [Unfollow](../accounts_gen.go#L282 "unfollowUser") | `POST /api/rel/unfollow/{username}` | JSON | `follow:write` |

## Server

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Version](../accounts_gen.go#L298 "apiVersion") | `GET /api/version` | JSON | — |

## Simuls

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [List](../tournaments_gen.go#L475 "apiSimul") | `GET /api/simul` | JSON | — |

## Studies

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [ByUser](../broadcasts_gen.go#L554 "studyListMetadata") | `GET /api/study/by/{username}` | NDJSON | `study:read` |
| [ByUserPGN](../broadcasts_gen.go#L579 "studyExportAllPgn") | `GET /api/study/by/{username}/export.pgn` | PGN | `study:read` |
| [ChapterPGN](../broadcasts_gen.go#L702 "studyChapterPgn") | `GET /api/study/{studyId}/{chapterId}.pgn` | PGN | `study:read` |
| [Create](../broadcasts_gen.go#L525 "apiStudyPost") | `POST /api/study` | JSON | `study:write` |
| [DeleteChapter](../broadcasts_gen.go#L681 "apiStudyStudyIdChapterIdDelete") | `DELETE /api/study/{studyId}/{chapterId}` | Empty | `study:write` |
| [ExportPGN](../broadcasts_gen.go#L628 "studyAllChaptersPgn") | `GET /api/study/{studyId}.pgn` | PGN | `study:read` |
| [Headers](../broadcasts_gen.go#L648 "studyAllChaptersHead") | `HEAD /api/study/{studyId}.pgn` | Headers | — |
| [ImportPGN](../broadcasts_gen.go#L661 "apiStudyImportPGN") | `POST /api/study/{studyId}/import-pgn` | JSON | `study:write` |
| [Member](../broadcasts_gen.go#L604 "studyListMember") | `GET /api/study/member` | NDJSON | `study:read` |
| [UpdateMoves](../broadcasts_gen.go#L722 "apiStudyChapterMoves") | `POST /api/study/{studyId}/{chapterId}/moves` | Empty | `study:write` |
| [UpdateTags](../broadcasts_gen.go#L738 "apiStudyChapterTags") | `POST /api/study/{studyId}/{chapterId}/tags` | Empty | `study:write` |

## Swiss

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Create](../tournaments_gen.go#L490 "apiSwissNew") | `POST /api/swiss/new/{teamId}` | JSON | `tournament:write` |
| [Games](../tournaments_gen.go#L584 "gamesBySwiss") | `GET /api/swiss/{id}/games` | NDJSON | — |
| [GamesPGN](../tournaments_gen.go#L610 "gamesBySwiss") | `GET /api/swiss/{id}/games` | PGN | — |
| [Get](../tournaments_gen.go#L524 "swiss") | `GET /api/swiss/{id}` | JSON | — |
| [Join](../tournaments_gen.go#L635 "apiSwissJoin") | `POST /api/swiss/{id}/join` | JSON | `tournament:write` |
| [Results](../tournaments_gen.go#L656 "resultsBySwiss") | `GET /api/swiss/{id}/results` | NDJSON | — |
| [ScheduleNextRound](../tournaments_gen.go#L673 "apiSwissScheduleNextRound") | `POST /api/swiss/{id}/schedule-next-round` | Empty | `tournament:write` |
| [TRF](../tournaments_gen.go#L716 "swissTrf") | `GET /swiss/{id}.trf` | Text | — |
| [Terminate](../tournaments_gen.go#L689 "apiSwissTerminate") | `POST /api/swiss/{id}/terminate` | JSON | `tournament:write` |
| [Update](../tournaments_gen.go#L537 "apiSwissUpdate") | `POST /api/swiss/{id}/edit` | JSON | `tournament:write` |
| [Withdraw](../tournaments_gen.go#L702 "apiSwissWithdraw") | `POST /api/swiss/{id}/withdraw` | JSON | `tournament:write` |

## TV

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [ChannelFeed](../games_gen.go#L824 "tvChannelFeed") | `GET /api/tv/{channel}/feed` | NDJSON | — |
| [Channels](../games_gen.go#L743 "tvChannels") | `GET /api/tv/channels` | JSON | — |
| [Feed](../games_gen.go#L756 "tvFeed") | `GET /api/tv/feed` | NDJSON | — |
| [Games](../games_gen.go#L778 "tvChannelGames") | `GET /api/tv/{channel}` | NDJSON | — |
| [GamesPGN](../games_gen.go#L801 "tvChannelGames") | `GET /api/tv/{channel}` | PGN | — |

## Tablebase

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Antichess](../analysis_gen.go#L330 "antichessAtomic") | `GET /antichess` | JSON | — |
| [Atomic](../analysis_gen.go#L344 "tablebaseAtomic") | `GET /atomic` | JSON | — |
| [Standard](../analysis_gen.go#L362 "tablebaseStandard") | `GET /standard` | JSON | — |

## Teams

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Accept](../tournaments_gen.go#L841 "teamRequestAccept") | `POST /api/team/{teamId}/request/{userId}/accept` | JSON | `team:lead` |
| [Arenas](../tournaments_gen.go#L808 "apiTeamArena") | `GET /api/team/{teamId}/arena` | NDJSON | — |
| [ByUser](../tournaments_gen.go#L752 "teamOfUsername") | `GET /api/team/of/{username}` | JSON | — |
| [Decline](../tournaments_gen.go#L854 "teamRequestDecline") | `POST /api/team/{teamId}/request/{userId}/decline` | JSON | `team:lead` |
| [Get](../tournaments_gen.go#L787 "teamShow") | `GET /api/team/{teamId}` | JSON | — |
| [Join](../tournaments_gen.go#L979 "teamIdJoin") | `POST /team/{teamId}/join` | JSON | `team:write` |
| [Kick](../tournaments_gen.go#L828 "teamIdKickUserId") | `POST /api/team/{teamId}/kick/{userId}` | JSON | `team:lead` |
| [List](../tournaments_gen.go#L736 "teamAll") | `GET /api/team/all` | JSON | — |
| [Members](../tournaments_gen.go#L921 "teamIdUsers") | `GET /api/team/{teamId}/users` | NDJSON | `team:read` |
| [MessageAll](../tournaments_gen.go#L996 "teamIdPmAll") | `POST /team/{teamId}/pm-all` | JSON | `team:lead` |
| [Quit](../tournaments_gen.go#L1012 "teamIdQuit") | `POST /team/{teamId}/quit` | JSON | `team:write` |
| [Requests](../tournaments_gen.go#L871 "teamRequests") | `GET /api/team/{teamId}/requests` | JSON | `team:read` |
| [Search](../tournaments_gen.go#L770 "teamSearch") | `GET /api/team/search` | JSON | — |
| [Swiss](../tournaments_gen.go#L896 "apiTeamSwiss") | `GET /api/team/{teamId}/swiss` | NDJSON | — |
| [Updates](../tournaments_gen.go#L942 "teamUpdates") | `GET /team/updates` | JSON | `team:read` |
| [UpdatesByTeam](../tournaments_gen.go#L962 "teamUpdatesByTeamId") | `GET /team/updates/{teamId}` | JSON | `team:read` |

## Users

| Method | Endpoint | Response | OAuth scopes |
|---|---|---|---|
| [Activity](../accounts_gen.go#L433 "apiUserActivity") | `GET /api/user/{username}/activity` | JSON | — |
| [Autocomplete](../accounts_gen.go#L357 "apiPlayerAutocomplete") | `GET /api/player/autocomplete` | JSON | — |
| [ByIDs](../accounts_gen.go#L506 "apiUsers") | `POST /api/users` | JSON | — |
| [Crosstable](../accounts_gen.go#L317 "apiCrosstable") | `GET /api/crosstable/{user1}/{user2}` | JSON | — |
| [Get](../accounts_gen.go#L413 "apiUser") | `GET /api/user/{username}` | JSON | — |
| [Leaderboard](../accounts_gen.go#L381 "playerTopNbPerfType") | `GET /api/player/top/{nb}/{perfType}` | JSON | — |
| [LiveStreamers](../accounts_gen.go#L394 "streamerLive") | `GET /api/streamer/live` | JSON | — |
| [Notes](../accounts_gen.go#L446 "readNote") | `GET /api/user/{username}/note` | JSON | — |
| [Performance](../accounts_gen.go#L475 "apiUserPerf") | `GET /api/user/{username}/perf/{perf}` | JSON | — |
| [RatingHistory](../accounts_gen.go#L488 "apiUserRatingHistory") | `GET /api/user/{username}/rating-history` | JSON | — |
| [Status](../accounts_gen.go#L531 "apiUsersStatus") | `GET /api/users/status` | JSON | — |
| [Top](../accounts_gen.go#L334 "player") | `GET /api/player` | JSON | — |
| [WriteNote](../accounts_gen.go#L459 "writeNote") | `POST /api/user/{username}/note` | JSON | — |
