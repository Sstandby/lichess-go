// Bot prints events from a bot account or one of its games.
package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"os/signal"

	lichess "github.com/Sstandby/lichess-go"
)

func watch(ctx context.Context, c *lichess.Client, gameID string, out io.Writer) error {
	var stream *lichess.Stream[lichess.Event]
	var err error
	if gameID == "" {
		stream, err = c.Bot.Events(ctx)
	} else {
		stream, err = c.Bot.StreamGame(ctx, gameID)
	}
	if err != nil {
		return err
	}

	for event, err := range stream.All() {
		if err != nil {
			return err
		}
		switch data := event.Data.(type) {
		case *lichess.ChallengeEvent:
			fmt.Fprintln(out, "Challenge from", data.Challenge.Challenger.Name)
		case *lichess.GameStartEvent:
			fmt.Fprintln(out, "Game started", data.Game.GameID)
		case *lichess.GameFinishEvent:
			fmt.Fprintln(out, "Game finished", data.Game.GameID)
		case *lichess.GameFullEvent:
			fmt.Fprintln(out, "Initial position", data.InitialFEN, "Moves", data.State.Moves)
		case *lichess.GameStateEvent:
			fmt.Fprintln(out, "Status", data.Status, "Moves", data.Moves)
		}
	}
	return nil
}

func main() {
	token := os.Getenv("LICHESS_TOKEN")
	if token == "" {
		log.Fatal("Set LICHESS_TOKEN to a bot account token")
	}
	c, err := lichess.NewClient(lichess.WithToken(token), lichess.WithUserAgent("lichess-go bot observer"))
	if err != nil {
		log.Fatal(err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := watch(ctx, c, os.Getenv("LICHESS_GAME_ID"), os.Stdout); err != nil && !errors.Is(err, context.Canceled) {
		log.Fatal(err)
	}
}
