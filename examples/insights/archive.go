package insights

import (
	"context"
	"errors"
	"slices"
	"strings"

	lichess "github.com/Sstandby/lichess-go"
)

type Filter struct {
	Speed string
	Limit int
	All   bool
	Until *int64
}

const AllSpeeds = "all"

// Set All with a zero Limit to stream until Lichess finishes or ctx is canceled.
func Archive(ctx context.Context, client *lichess.Client, player string, filter Filter, visit func(lichess.GameJSON) error) error {
	speeds := []string{
		lichess.PerfTypeUltraBullet, lichess.PerfTypeBullet, lichess.PerfTypeBlitz,
		lichess.PerfTypeRapid, lichess.PerfTypeClassical, lichess.PerfTypeCorrespondence,
	}
	if filter.Speed != AllSpeeds {
		if !slices.Contains(speeds, filter.Speed) {
			return errors.New("unknown time control")
		}
		speeds = []string{filter.Speed}
	}
	perf := strings.Join(speeds, ",")
	var maxGames *int64
	if filter.All {
		if filter.Limit != 0 {
			return errors.New("cannot combine all games with a limit")
		}
	} else {
		if filter.Limit < 1 || filter.Limit > 500 {
			return errors.New("choose between 1 and 500 games or request all games")
		}
		maxGames = lichess.Ptr(int64(filter.Limit))
	}
	games, err := client.Games.ByUser(ctx, player, &lichess.GamesByUserOptions{
		Max: maxGames, PerfType: &perf, Until: filter.Until,
		Finished: lichess.Ptr(true), Ongoing: lichess.Ptr(false),
		Moves: lichess.Ptr(true), Clocks: lichess.Ptr(true), Opening: lichess.Ptr(true),
		Evals: lichess.Ptr(true), Division: lichess.Ptr(true),
	})
	if err != nil {
		return err
	}
	seen := make(map[string]bool, filter.Limit)
	for g, err := range games.All() {
		if err != nil {
			return err
		}
		if !slices.Contains(speeds, g.Speed) || g.Variant != lichess.VariantKeyStandard ||
			g.ID == "" || seen[g.ID] || g.Moves == nil || strings.TrimSpace(*g.Moves) == "" ||
			g.InitialFEN != nil && *g.InitialFEN != "startpos" {
			continue
		}
		switch g.Status {
		case "mate", "resign", "stalemate", "draw", "outoftime", "timeout", "insufficientMaterialClaim":
		default:
			continue
		}
		seen[g.ID] = true
		if err := visit(g); err != nil {
			return err
		}
		if !filter.All && len(seen) == filter.Limit {
			break
		}
	}
	return nil
}
