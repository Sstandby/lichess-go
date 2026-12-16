# Timeouts, errors and rate limits

[README](../README.md) · [Lichess API usage](https://lichess.org/api#description/introduction) · [HTTP handler example](../examples/web/profile.go)

## Time budgets

An ordinary call has a 30-second fallback deadline, including time in the
request queue. An explicit context deadline takes precedence.
`WithRequestTimeout` changes the fallback. Set it to zero to disable it.

Streams, raw downloads, external engine polling and engine submissions use
the caller's context. A nonzero `http.Client.Timeout` passed through
`WithHTTPClient` also applies to long-running streams. The SDK shares the
supplied transport and disables cookies and redirects.

## Inspect an error

```go
func retryDelay(err error) (time.Duration, bool) {
    var apiErr *lichess.APIError
    if errors.As(err, &apiErr) && apiErr.StatusCode == http.StatusTooManyRequests {
        return apiErr.RetryAfter, true
    }
    return 0, false
}
```

| Signal | Meaning |
| --- | --- |
| `errors.Is(err, context.Canceled)` | The caller canceled the request. |
| `errors.Is(err, context.DeadlineExceeded)` | The call exceeded its time budget. |
| `APIError.StatusCode` | The HTTP status returned by Lichess or a local 429. |
| `APIError.Local` | A cooldown prevented the request from reaching the server. |
| `APIError.Message` | The response detail, which may contain private data. |

The default error string includes the operation and status and omits the
response body. An external engine poll can complete with HTTP 204. In that
case `ExternalEngine.Acquire` returns `(nil, nil)`, meaning there is no job.

## Sharing a client

Lichess recommends making one request at a time. Each server has a separate
queue. A regular request holds its place until the response body closes.
A stream releases its place after the headers arrive, so a bot can submit a move
while reading game events.

After HTTP 429, the SDK honors `Retry-After` in seconds or as an HTTP date.
It waits one minute when the header is missing or invalid. During the pause,
new calls to that server return a local 429 immediately. Schedule a fresh read
after the reported delay if the caller still needs it. Verify the outcome of
a failed write before attempting it again.

## Multiple replicas

A base client and its `ForToken` sessions share limits within one process.
For several replicas, coordinate outbound requests and cooldowns in your
application. Batch compatible reads with `Users.Status`, `Users.ByIDs` or
`Games.ExportByIDs`. Assign one consumer to each account's global event
stream and distribute those events internally.
