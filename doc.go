// Package lichess is a Go client for the Lichess HTTP API.
//
// Create a [Client] with [NewClient] and reuse it across requests. Services
// group related calls, such as [UsersService.Get] and [GamesService.ByUser].
// Call [Client.ForToken] to use another account with the same connections.
//
// For NDJSON feeds, range over [Stream.All] or call [Stream.Next] and
// [Stream.Close] directly. Cancel the request context to stop a live feed.
package lichess

//go:generate go -C internal/generate run .
