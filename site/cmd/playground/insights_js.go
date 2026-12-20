package main

import (
	"context"
	"encoding/json"
	"errors"
	"syscall/js"
	"time"

	lichess "github.com/Sstandby/lichess-go"
	"github.com/Sstandby/lichess-go/examples/insights"
)

type filters struct {
	insights.Filter
	Rating int64
}

func loadArchive(ctx context.Context, client *lichess.Client, player string, opts filters, progress js.Value) (int, error) {
	if !opts.All {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, 3*time.Minute)
		defer cancel()
	}
	var count int
	if !progress.Truthy() {
		return 0, errors.New("missing archive callback")
	}
	err := insights.Archive(ctx, client, player, opts.Filter, func(g lichess.GameJSON) error {
		data, err := json.Marshal(g)
		if err != nil {
			return err
		}
		progress.Invoke(string(data))
		count++
		return nil
	})
	return count, err
}

// An authorized client lives only in this WebAssembly instance. Other
// playground examples continue to use the original anonymous client.
type insightSession struct {
	signedIn *lichess.Client
}

func (s *insightSession) run(ctx context.Context, client *lichess.Client, action, input, options string, progress js.Value) (any, error) {
	switch action {
	case "connect":
		url, pending, err := client.OAuth.Begin("lichess-go-insights", input)
		return map[string]any{"url": url, "pending": pending}, err
	case "callback":
		var callback struct {
			Pending     lichess.Authorization
			Code, State string
		}
		if err := json.Unmarshal([]byte(options), &callback); err != nil {
			return nil, err
		}
		if callback.Pending.RedirectURI != input || callback.Pending.ClientID != "lichess-go-insights" {
			return nil, lichess.ErrInvalidState
		}
		token, err := client.OAuth.Exchange(ctx, callback.Pending, callback.State, callback.Code)
		if err != nil {
			return nil, err
		}
		authorized, err := client.ForToken(token.AccessToken)
		if err != nil {
			return nil, err
		}
		s.signedIn = authorized
		return true, nil
	case "connected":
		return s.signedIn != nil, nil
	case "disconnect":
		if s.signedIn != nil {
			active := s.signedIn
			s.signedIn = nil
			return true, active.OAuth.Revoke(ctx)
		}
		return true, nil
	}
	if s.signedIn != nil {
		client = s.signedIn
	}
	var opts filters
	if options != "" {
		if err := json.Unmarshal([]byte(options), &opts); err != nil {
			return nil, err
		}
	}
	switch action {
	case "archive":
		return loadArchive(ctx, client, input, opts, progress)
	case "peers":
		return client.Explorer.Lichess(ctx, &lichess.ExplorerLichessOptions{
			FEN: &input, Speeds: []string{opts.Speed}, Ratings: []int64{opts.Rating},
			Moves: lichess.Ptr(int64(5)), TopGames: lichess.Ptr(int64(0)), RecentGames: lichess.Ptr(int64(0)),
		})
	case "masters":
		return client.Explorer.Masters(ctx, &lichess.ExplorerMastersOptions{
			FEN: &input, Moves: lichess.Ptr(int64(5)), TopGames: lichess.Ptr(int64(0)),
		})
	}
	return nil, errors.New("unknown example")
}
