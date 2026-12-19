package insights

import (
	"context"
	"errors"
	"strings"

	lichess "github.com/Sstandby/lichess-go"
)

type Filter struct {
	Speed string
	Limit int
	Until *int64
}

// Archive streams a single time control. Keep games without engine analysis
// so that the sample doesn't favor players who request it after a loss.
func Archive(ctx context.Context, client *lichess.Client, player string, filter Filter, visit func(lichess.GameJSON) error) error {
	speed, limit := filter.Speed, filter.Limit
	switch speed {
	case lichess.PerfTypeUltraBullet, lichess.PerfTypeBullet, lichess.PerfTypeBlitz,
		lichess.PerfTypeRapid, lichess.PerfTypeClassical, lichess.PerfTypeCorrespondence:
	default:
		return errors.New("unknown time control")
	}
	if limit < 1 || limit > 500 {
		return errors.New("choose between 1 and 500 games")
	}
	games, err := client.Games.ByUser(ctx, player, &lichess.GamesByUserOptions{
		Max: lichess.Ptr(int64(limit)), PerfType: &speed, Until: filter.Until,
		Finished: lichess.Ptr(true), Ongoing: lichess.Ptr(false),
		Moves: lichess.Ptr(true), Clocks: lichess.Ptr(true), Opening: lichess.Ptr(true),
		Evals: lichess.Ptr(true), Division: lichess.Ptr(true),
	})
	if err != nil {
		return err
	}
	seen := make(map[string]bool, limit)
	for g, err := range games.All() {
		if err != nil {
			return err
		}
		if g.Speed != speed || g.Variant != lichess.VariantKeyStandard ||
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
		if len(seen) == limit {
			break
		}
	}
	return nil
}
