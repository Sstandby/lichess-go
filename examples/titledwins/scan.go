package titledwins

import (
	"context"
	"slices"
	"strings"

	lichess "github.com/Sstandby/lichess-go"
)

// Win records the opponent's title as returned by the export. Lichess does
// not provide a history of the titles held on the date of each game.
type Win struct {
	GameID    string `json:"gameId"`
	Opponent  string `json:"opponent"`
	Name      string `json:"name"`
	Title     string `json:"title"`
	Rating    *int64 `json:"rating,omitempty"`
	Color     string `json:"color"`
	CreatedAt int64  `json:"createdAt"`
	Perf      string `json:"perf"`
	Opening   string `json:"opening,omitempty"`
	Rated     bool   `json:"rated"`
}

// Cursor keeps the games already counted at the oldest timestamp in a scan.
type Cursor struct {
	Time int64    `json:"time"`
	IDs  []string `json:"ids"`
}

// Batch contains only the games processed since the preceding update.
type Batch struct {
	Checked int    `json:"checked"`
	Wins    []Win  `json:"wins"`
	Cursor  Cursor `json:"cursor"`
}

// Scan checks the latest 100 finished games, or continues through older
// history from a previous cursor. The bool reports whether the limit was hit.
func Scan(ctx context.Context, client *lichess.Client, username string, from *Cursor, report func(Batch) error) (bool, error) {
	const recent = 100
	opts := &lichess.GamesByUserOptions{
		Moves: lichess.Ptr(false), Clocks: lichess.Ptr(false),
		Evals: lichess.Ptr(false), Opening: lichess.Ptr(true),
		Finished: lichess.Ptr(true), Ongoing: lichess.Ptr(false),
	}
	var cursor Cursor
	if from == nil {
		opts.Max = lichess.Ptr(int64(recent))
	} else {
		// Include the boundary millisecond in case multiple games started together.
		cursor = *from
		opts.Until = lichess.Ptr(cursor.Time + 1)
	}
	games, err := client.Games.ByUser(ctx, username, opts)
	if err != nil {
		return false, err
	}
	// In a browser, cancelling fetch after the headers requires closing its reader.
	stop := context.AfterFunc(ctx, func() { games.Close() })
	defer stop()
	var batch Batch
	total := 0
	for game, err := range games.All() {
		if err != nil {
			if batch.Checked > 0 {
				if sendErr := report(batch); sendErr != nil {
					return false, sendErr
				}
			}
			return false, err
		}
		if game.CreatedAt <= 0 || game.ID == "" {
			continue
		}
		if cursor.Time > 0 && (game.CreatedAt > cursor.Time || game.CreatedAt == cursor.Time && slices.Contains(cursor.IDs, game.ID)) {
			continue
		}
		if game.CreatedAt != cursor.Time {
			cursor = Cursor{Time: game.CreatedAt}
		}
		cursor.IDs = append(cursor.IDs, game.ID)
		batch.Cursor = cursor
		total++
		batch.Checked++
		if win, ok := victory(game, username); ok {
			batch.Wins = append(batch.Wins, win)
		}
		if batch.Checked == 25 {
			if err := report(batch); err != nil {
				return false, err
			}
			batch = Batch{}
		}
	}
	if batch.Checked > 0 {
		if err := report(batch); err != nil {
			return false, err
		}
	}
	return from == nil && total == recent, ctx.Err()
}

func victory(game lichess.GameJSON, username string) (Win, bool) {
	if game.Winner == nil || game.ID == "" {
		return Win{}, false
	}
	winner, loser := game.Players.White, game.Players.Black
	switch *game.Winner {
	case lichess.GameColorBlack:
		winner, loser = loser, winner
	case lichess.GameColorWhite:
	default:
		return Win{}, false
	}
	user := loser.User
	if winner.User == nil || !strings.EqualFold(winner.User.ID, username) ||
		user == nil || user.ID == "" || user.Title == nil || *user.Title == "" || *user.Title == lichess.TitleBOT {
		return Win{}, false
	}
	win := Win{
		GameID: game.ID, Opponent: user.ID, Name: user.Name, Title: *user.Title, Rating: loser.Rating,
		Color: *game.Winner, CreatedAt: game.CreatedAt, Perf: game.Perf, Rated: game.Rated,
	}
	if game.Opening != nil {
		win.Opening = game.Opening.Name
	}
	return win, true
}
