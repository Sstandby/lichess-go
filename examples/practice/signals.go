package practice

import (
	"strings"

	lichess "github.com/Sstandby/lichess-go"
)

func strongestSignal(game lichess.GameJSON, color string) (string, Focus) {
	var moves []string
	if game.Moves != nil {
		moves = strings.Fields(*game.Moves)
	}
	focus := Focus{GameID: game.ID, Color: color}
	angle, severity := "", 0
	first := 0
	if color == lichess.GameColorBlack {
		first = 1
	}
	// Analysis entry i describes the position after ply i+1.
	for i := first; i < len(game.Analysis); i += 2 {
		entry := game.Analysis[i]
		if i > 0 && missedMateInOne(game.Analysis[i-1], entry, color) {
			angle, focus.Reason, focus.Ply = "mateIn1", "Missed mate in one", i+1
			break
		}
		if entry.Judgment == nil || entry.Judgment.Name == nil {
			continue
		}
		reason := *entry.Judgment.Name
		score := map[string]int{"Inaccuracy": 1, "Mistake": 2, "Blunder": 3}[reason]
		stage := phase(game.Division, i)
		if score > severity && stage != "" {
			angle, severity = stage, score
			focus.Ply, focus.Reason = i+1, reason
		}
	}
	if angle != "" {
		if focus.Ply <= len(moves) {
			focus.Move = moves[focus.Ply-1]
		}
		return angle, focus
	}

	// A result is weaker evidence than a move judgment. Never infer a
	// positional error from a flag fall or an opponent's mistake.
	if game.Winner == nil || *game.Winner == color {
		return "", Focus{}
	}
	focus.Ply = len(moves)
	switch game.Status {
	case lichess.GameStatusNameMate:
		focus.Reason = "Checkmated"
		return "defensiveMove", focus
	case lichess.GameStatusNameResign:
		if len(moves) > 0 {
			focus.Reason = "Resigned"
			return phase(game.Division, len(moves)), focus
		}
	}
	return "", Focus{}
}

func missedMateInOne(before, after lichess.GameMoveAnalysis, color string) bool {
	if before.Mate == nil || after.Eval == nil && after.Mate == nil {
		return false
	}
	sign := int64(1)
	if color == lichess.GameColorBlack {
		sign = -1
	}
	return *before.Mate == sign && (after.Mate == nil || *after.Mate*sign < 0)
}

func phase(division *lichess.GameJSONDivision, played int) string {
	if division == nil {
		return ""
	}
	switch {
	case division.End != nil && played >= int(*division.End):
		return "endgame"
	case division.Middle != nil && played >= int(*division.Middle):
		return "middlegame"
	case division.Middle != nil:
		return "opening"
	default:
		return ""
	}
}
