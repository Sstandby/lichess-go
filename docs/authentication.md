# Authentication

[README](../README.md) · [OAuth methods](../api/operations.md#oauth) · [Lichess authentication](https://lichess.org/api#tag/OAuth)

Public endpoints work with `lichess.NewClient()`. Use a personal token for a
script you run yourself. For a service that acts on behalf of other players,
let each player authorize the app through Lichess.

## Personal access tokens

Create a [personal access token](https://lichess.org/account/oauth/token)
with the permissions your application needs. Load it from a secret store or
an environment variable. The client accepts an empty token for anonymous use,
so check for a missing value before requesting private data.

The [bot example](streaming.md#a-bots-event-loop) can read a local `.env` file.
The SDK itself only uses the credentials you pass to it.

```go
func account(ctx context.Context) (*lichess.UserExtended, error) {
    token := os.Getenv("LICHESS_TOKEN")
    if token == "" {
        return nil, errors.New("set LICHESS_TOKEN to read your account")
    }
    client, err := lichess.NewClient(
        lichess.WithUserAgent("ClubDashboard"),
        lichess.WithToken(token),
    )
    if err != nil {
        return nil, err
    }
    return client.Account.Me(ctx)
}
```

## Browser sign-in

Use the [authorization code flow with PKCE](https://www.rfc-editor.org/rfc/rfc7636).
The SDK generates a fresh state and verifier for every login and uses S256
for the code challenge.

1. Choose a client ID and configure the redirect URI on the server.
   Call `loginURL, pending, err := base.OAuth.Begin(clientID, redirectURI, "challenge:read")`.
   Select scopes for the actions your app performs.
2. Save `pending` in a short-lived server-side session bound to the browser.
   Redirect the browser to `loginURL`. Keep the verifier on the server.
3. In the callback, retrieve and consume the pending session once. Handle a
   denied request before attempting to exchange a code.
4. Call `token, err := base.OAuth.Exchange(ctx, *pending, state, code)` with the
   values from the callback. A mismatched state returns `lichess.ErrInvalidState`
   before any HTTP request.
5. Store `token.AccessToken` securely on the server. Lichess does not issue
   refresh tokens. Start a new login when the token expires or is revoked.

## Multiple accounts

Create one base client at startup. After authenticating the incoming request,
pass its session token to `base.ForToken`. Each derived client has its own
credentials and shares the base client's transport and per-server request queue.
Passing an empty string yields an anonymous client.

The [profile handler](../examples/web/profile.go) accepts an application-provided
session lookup and returns only the player's ID and username. It also propagates
request cancellation and reports the remaining wait when Lichess rate-limits a call.

## Credential boundaries

The SDK sends bearer tokens to the main Lichess server and Opening Explorer.
The authorization endpoint, token exchange and token test omit that header.
Tablebase and the external analysis worker receive no bearer token.

Only use `WithServerURL` with trusted hosts. A custom main or explorer host can
receive account credentials. Avoid logging request URLs, form bodies and
`APIError.Message`. Some Lichess endpoints carry player tokens in the query.
