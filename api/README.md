# Lichess OpenAPI snapshot

[Method index](operations.md) · [Upstream repository](https://github.com/lichess-org/api) · [Source YAML](https://lichess.org/api/openapi.yaml)

The generator reads [lichess.yaml](lichess.yaml) locally. This snapshot uses
OpenAPI 3.1 and describes version **2.0.187** of the Lichess API reference.
The original file was downloaded as `lichessorg-api-reference.yaml`.

| Source | Value |
| --- | --- |
| Original SHA-256 | `7149a6d9ea1af7643fe0728ca8b76ddb2b22bd499c8ea9b21c56e87ae6ea33d5` |
| Specification license | [AGPL-3.0-or-later](AGPL-3.0.txt) |

The [Lichess API project](https://github.com/lichess-org/api) publishes the
specification under the GNU Affero General Public License, version 3 or later.
The copy in this directory retains that license. The [MIT license](../LICENSE)
covers the original code in lichess-go.

On December 16, 2026, we made two changes to the examples used as test fixtures.

- Example tokens use `reference-token-N` placeholders. Repeated tokens keep the same placeholder.
- The puzzle ID `0X24d` in the `apiPuzzleReplay` example is quoted so YAML preserves it as a string.

The [contributor guide](../CONTRIBUTING.md#updating-the-api) describes how to refresh the snapshot.
