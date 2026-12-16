package opening

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	lichess "github.com/Sstandby/lichess-go"
)

// Result counts each ongoing standard game with published moves once.
type Result struct {
	Checked int                `json:"checked"`
	Matches []lichess.GameJSON `json:"matches"`
}

// Find compares canonical SAN moves from the starting position. TV is a
// sample, and a game may have progressed beyond its last published move.
func Find(ctx context.Context, client *lichess.Client, channels, line []string) (Result, error) {
	if len(line) == 0 || len(channels) == 0 {
		return Result{}, errors.New("choose a channel and enter at least one move")
	}

	result := Result{Matches: []lichess.GameJSON{}}
	seen := make(map[string]bool)
	for _, channel := range channels {
		games, err := client.TV.Games(ctx, channel, &lichess.TVGamesOptions{
			Nb:     lichess.Ptr(int64(30)),
			Moves:  lichess.Ptr(true),
			Clocks: lichess.Ptr(false),
		})
		if err != nil {
			return Result{}, fmt.Errorf("%s: %w", channel, err)
		}
		for game, err := range games.All() {
			if err != nil {
				return Result{}, fmt.Errorf("%s: %w", channel, err)
			}
			if game.Status != lichess.GameStatusNameStarted || game.Variant != lichess.VariantKeyStandard ||
				game.Moves == nil || seen[game.ID] {
				continue
			}
			moves := strings.Fields(*game.Moves)
			if len(moves) == 0 {
				continue
			}
			seen[game.ID] = true
			result.Checked++
			if len(moves) >= len(line) && slices.Equal(moves[:len(line)], line) {
				result.Matches = append(result.Matches, game)
			}
		}
	}
	return result, nil
}
