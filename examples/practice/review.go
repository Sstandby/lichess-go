package practice

import (
	"context"
	"errors"
	"sort"
	"strings"

	lichess "github.com/Sstandby/lichess-go"
)

type Report struct {
	Checked  int     `json:"checked"`
	Standard int     `json:"standard"`
	Analyzed int     `json:"analyzed"`
	Themes   []Theme `json:"themes"`
}

type Theme struct {
	Angle string  `json:"angle"`
	Games []Focus `json:"games"`
}

type Focus struct {
	GameID string `json:"gameId"`
	Color  string `json:"color"`
	Ply    int    `json:"ply"`
	Reason string `json:"reason"`
	Move   string `json:"move,omitempty"`
}

// Review keeps one training signal per game so a single long game cannot
// outweigh a recurring problem. Themes are ordered by the number of games.
func Review(ctx context.Context, client *lichess.Client, username string, limit int) (Report, error) {
	if limit < 10 || limit > 100 {
		return Report{}, errors.New("choose between 10 and 100 games")
	}
	games, err := client.Games.ByUser(ctx, username, &lichess.GamesByUserOptions{
		Max: lichess.Ptr(int64(limit)), Finished: lichess.Ptr(true), Ongoing: lichess.Ptr(false),
		Evals: lichess.Ptr(true), Division: lichess.Ptr(true), Moves: lichess.Ptr(true), Clocks: lichess.Ptr(false),
	})
	if err != nil {
		return Report{}, err
	}
	report := Report{Themes: []Theme{}}
	seen := make(map[string]bool)
	for game, err := range games.All() {
		if err != nil {
			return Report{}, err
		}
		if game.ID == "" || seen[game.ID] {
			continue
		}
		seen[game.ID] = true
		report.include(game, username)
		if report.Checked == limit {
			break
		}
	}
	sort.SliceStable(report.Themes, func(i, j int) bool {
		return len(report.Themes[i].Games) > len(report.Themes[j].Games)
	})
	return report, nil
}

func (r *Report) include(game lichess.GameJSON, username string) {
	switch game.Status {
	case lichess.GameStatusNameMate, lichess.GameStatusNameResign, lichess.GameStatusNameStalemate,
		lichess.GameStatusNameDraw, lichess.GameStatusNameOutoftime, lichess.GameStatusNameTimeout:
	default:
		return
	}
	var color string
	switch {
	case game.Players.White.User != nil && strings.EqualFold(game.Players.White.User.ID, username):
		color = lichess.GameColorWhite
	case game.Players.Black.User != nil && strings.EqualFold(game.Players.Black.User.ID, username):
		color = lichess.GameColorBlack
	default:
		return
	}
	r.Checked++
	if game.Variant != lichess.VariantKeyStandard || game.InitialFEN != nil && *game.InitialFEN != "startpos" {
		return
	}
	r.Standard++
	if len(game.Analysis) > 0 {
		r.Analyzed++
	}
	angle, focus := strongestSignal(game, color)
	if angle == "" {
		return
	}
	for i := range r.Themes {
		if r.Themes[i].Angle == angle {
			r.Themes[i].Games = append(r.Themes[i].Games, focus)
			return
		}
	}
	r.Themes = append(r.Themes, Theme{Angle: angle, Games: []Focus{focus}})
}
