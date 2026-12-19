//go:build js && wasm

package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"syscall/js"
	"time"

	lichess "github.com/Sstandby/lichess-go"
	"github.com/Sstandby/lichess-go/examples/opening"
	"github.com/Sstandby/lichess-go/examples/practice"
	"github.com/Sstandby/lichess-go/examples/titledwins"
)

func run(session *insightSession, client *lichess.Client, example, input, options string, signal, progress js.Value) (any, error) {
	var ctx context.Context
	var cancel context.CancelFunc
	if example == "archive" {
		ctx, cancel = context.WithTimeout(context.Background(), 3*time.Minute)
	} else if example == "wins" {
		ctx, cancel = context.WithCancel(context.Background())
	} else {
		ctx, cancel = context.WithTimeout(context.Background(), 30*time.Second)
	}
	defer cancel()
	if signal.Truthy() {
		abort := js.FuncOf(func(js.Value, []js.Value) any {
			cancel()
			return nil
		})
		defer abort.Release()
		signal.Call("addEventListener", "abort", abort)
		defer signal.Call("removeEventListener", "abort", abort)
		if signal.Get("aborted").Bool() {
			return nil, context.Canceled
		}
	}
	switch example {
	case "opening":
		return opening.Find(ctx, client, strings.Fields(input), strings.Fields(options))
	case "ratings":
		return client.Users.RatingHistory(ctx, input)
	case "player":
		return client.Users.Get(ctx, input, nil)
	case "wins":
		var cursor *titledwins.Cursor
		if err := json.Unmarshal([]byte(options), &cursor); err != nil {
			return nil, err
		}
		return titledwins.Scan(ctx, client, input, cursor, func(batch titledwins.Batch) error {
			data, err := json.Marshal(batch)
			if err == nil {
				progress.Invoke(string(data))
			}
			return err
		})
	case "review":
		limit, err := strconv.Atoi(options)
		if err != nil {
			return nil, err
		}
		return practice.Review(ctx, client, input, limit)
	case "puzzle":
		if input == "" {
			return client.Puzzles.Daily(ctx)
		}
		return client.Puzzles.Next(ctx, &lichess.PuzzlesNextOptions{Angle: &input})
	default:
		return session.run(ctx, client, example, input, options, progress)
	}
}

func message(err error) string {
	var api *lichess.APIError
	if errors.As(err, &api) {
		switch api.StatusCode {
		case 401, 403:
			return "Lichess requires authorization for this request."
		case 404:
			if api.Operation == "apiUser" {
				return "Player not found. Check the spelling of the username."
			}
			if api.Operation == "apiGamesUser" {
				return "Lichess did not return a game archive for this player."
			}
			return "Lichess could not find that resource."
		case 429:
			return fmt.Sprintf("Lichess rate limit reached. Try again in %s.", api.RetryAfter.Round(time.Second))
		default:
			return fmt.Sprintf("Lichess returned HTTP %d. Try again later.", api.StatusCode)
		}
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return "Lichess took too long to respond. Try again."
	}
	return "Could not read data from Lichess. Check your connection and try again."
}

func main() {
	client, err := lichess.NewClient(lichess.WithUserAgent("lichess-go interactive examples (https://github.com/Sstandby/lichess-go)"))
	if err != nil {
		panic(err)
	}

	var session insightSession
	// Return to the browser's event loop before net/http waits on fetch.
	js.Global().Set("lichessGo", js.FuncOf(func(_ js.Value, args []js.Value) any {
		example, input, options := args[0].String(), args[1].String(), args[2].String()
		resolve, reject := args[3], args[4]
		go func() {
			value, err := run(&session, client, example, input, options, args[5], args[6])
			if err != nil {
				reject.Invoke(message(err))
				return
			}
			data, err := json.Marshal(value)
			if err != nil {
				reject.Invoke("Could not encode the Lichess response.")
				return
			}
			resolve.Invoke(string(data))
		}()
		return nil
	}))
	select {}
}
