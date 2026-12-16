# Contributing to lichess-go

Start with Go 1.23 or newer. The SDK builds from the checked-in Go files.
The generator and contract tests use the YAML dependency declared in `go.mod`.

```sh
go mod download
go test -race -count=1 ./...
go vet ./...
```

## Repository layout

The module root is the public `lichess` package. All 24 services are available
through one import. Unit tests live next to the code they exercise.

| Location | What belongs here |
| --- | --- |
| [client.go](client.go) and [errors.go](errors.go) | Options, session credentials and public HTTP errors |
| [codec.go](codec.go) and [stream.go](stream.go) | Request encoding, JSON responses and NDJSON iteration |
| [events.go](events.go) and [users.go](users.go) | Payloads with more than one valid JSON shape |
| [oauth.go](oauth.go) | Browser sign-in and PKCE state checks |
| [internal/transport](internal/transport) | Host validation, route expansion, scheduling and HTTP 429 handling |
| [internal/generate](internal/generate) | OpenAPI reader, Go generator and contract tests |
| [api](api) | Pinned OpenAPI input and generated method index |
| [integration](integration) | Explicitly enabled live tests |
| [examples](examples) and [docs](docs) | Integrations, usage guides and README artwork |

### Following a call

For `client.Users.Get(ctx, username, nil)`, the generated method in
[accounts_gen.go](accounts_gen.go) selects the route and response type.
The client attaches the session's credentials. The transport escapes the
username as one path segment and waits for a free slot on the target server.
The JSON decoder reads `UserExtended` and closes the body, releasing that slot.

The generator groups methods by topic in six files. Start at the
[method index](api/operations.md) to jump to a specific declaration. The
client's service fields live in [services_gen.go](services_gen.go) and
shared types in [models_gen.go](models_gen.go).

## Updating the API

1. Compare the [upstream specification](https://lichess.org/api/openapi.yaml)
   with [api/lichess.yaml](api/lichess.yaml). Record the version, original
   checksum and any fixture edits in [api/README.md](api/README.md).
2. Review changed operation IDs and request or response types. Set public
   method names and descriptions in [names.go](internal/generate/names.go).
   Write the description so the first sentence reads naturally after the
   method name. Include any side effects the caller needs to know about.
3. Update [services.go](internal/generate/services.go) when adding a service.
   The generator reads schema composition in [spec.go](internal/generate/spec.go),
   names Go types in [models.go](internal/generate/models.go) and maps wire formats
   in [request.go](internal/generate/request.go) and [response.go](internal/generate/response.go).
   Cover exceptions to the schema with a focused test.
4. Run `go generate ./...`. Review the changes to `*_gen.go` and
   `api/operations.md`. Remove obsolete generated files if a service disappears.
5. Check the operation and example counts. Update the assertions only after
   accounting for each change. Run the suite and generate a second time to
   verify that the output is stable.

Go's [module layout guide](https://go.dev/doc/modules/layout) and
[documentation conventions](https://go.dev/doc/comment) explain the package
boundaries and comment style. Keep the runtime dependency list short.
Prefer small changes that build and pass their tests independently.

## Tests

The default suite uses local HTTP servers and a recording transport. It checks
routes, query parameters, form and JSON fields, response decoding and stream
cleanup. Cases without an upstream example use explicit fixtures. The offline
suite never submits a move, changes a profile or creates a tournament on Lichess.

```sh
go test -run TestAllOperations -v ./internal/generate
go test -coverpkg=.,./internal/transport -coverprofile=coverage.out ./...
go tool cover -func=coverage.out
```

The combined profile includes the public package and the HTTP transport.
It also counts their statements exercised by contract tests and examples.

### Optional live account test

With `LICHESS_TOKEN` set in your environment, run

```sh
go test -tags integration -run '^TestLiveAccount$' -count=1 ./integration
```

The test sends one authenticated `GET /api/account` and checks that the
response contains an ID and username. It skips when the variable is empty.
[CI](.github/workflows/ci.yml) runs offline tests on the minimum Go version
and the current stable release.
