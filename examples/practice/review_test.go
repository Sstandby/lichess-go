package practice

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

func TestReviewRanksDistinctGamesByThePlayersOwnErrors(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if r.URL.Path != "/api/games/user/Hero" || q.Get("max") != "20" || q.Get("division") != "true" ||
			q.Get("evals") != "true" || q.Get("finished") != "true" || q.Get("ongoing") != "false" || q.Has("analysed") {
			t.Errorf("unexpected export %v", r.URL)
		}
		const record = `{"id":"%s","status":"draw","variant":"standard","players":{"black":{"user":{"id":"hero"}}},"moves":"e4 e5 Nf3 Nc6 d4 d6","division":{"middle":2,"end":5},"analysis":[%s]}`
		const blunder = `{"judgment":{"name":"Blunder"}}`
		fmt.Fprintf(w, record+"\n", "first", blunder+`,{"judgment":{"name":"Mistake"}}`)
		fmt.Fprintf(w, record+"\n", "repeat", `{},{},{},`+blunder)
		fmt.Fprintf(w, record+"\n", "repeat", `{},{},{},`+blunder)
		fmt.Fprintf(w, record+"\n", "third", `{},{"judgment":{"name":"Inaccuracy"}},{},`+blunder+`,{},`+blunder)
		fmt.Fprintf(w, record+"\n", "opponent", blunder)
		fmt.Fprintf(w, record+"\n", "empty", "")
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	report, err := Review(context.Background(), client, "Hero", 20)
	if err != nil {
		t.Fatal(err)
	}
	if report.Checked != 5 || report.Analyzed != 4 || len(report.Themes) != 2 {
		t.Fatalf("report = %+v", report)
	}
	top := report.Themes[0]
	if top.Angle != "middlegame" || len(top.Games) != 2 || top.Games[1].Move != "Nc6" || top.Games[1].Ply != 4 {
		t.Fatalf("theme = %+v", top)
	}
	if report.Themes[1].Games[0].Reason != "Mistake" {
		t.Fatal("counted an opponent's blunder")
	}
}

func TestMateInOneRequiresEvidenceForTheCorrectSide(t *testing.T) {
	one, zero, minusOne := int64(1), int64(0), int64(-1)
	for _, tc := range []struct {
		color string
		mate  *int64
		after lichess.GameMoveAnalysis
		want  bool
	}{
		{"white", &one, lichess.GameMoveAnalysis{Eval: &zero}, true},
		{"black", &minusOne, lichess.GameMoveAnalysis{Mate: &one}, true},
		{"white", &minusOne, lichess.GameMoveAnalysis{Eval: &zero}, false},
		{"white", &one, lichess.GameMoveAnalysis{Mate: &zero}, false},
		{"black", &minusOne, lichess.GameMoveAnalysis{Mate: &minusOne}, false},
		{"black", &minusOne, lichess.GameMoveAnalysis{}, false},
	} {
		if got := missedMateInOne(lichess.GameMoveAnalysis{Mate: tc.mate}, tc.after, tc.color); got != tc.want {
			t.Errorf("missedMateInOne(%s, %d, %+v) = %v", tc.color, *tc.mate, tc.after, got)
		}
	}
}

func TestReviewSeparatesResultsFromAnalysis(t *testing.T) {
	var r Report
	game := lichess.GameJSON{
		ID: "loss", Variant: "standard", Status: "resign", Winner: lichess.Ptr("black"),
		Moves: lichess.Ptr("e4 e5 Nf3 Nc6"), Division: &lichess.GameJSONDivision{End: lichess.Ptr(int64(4))},
		Players: lichess.GamePlayers{White: lichess.GamePlayer{User: &lichess.LightUser{ID: "hero"}}},
	}
	r.include(game, "hero")
	game.Status = "mate"
	r.include(game, "hero")
	game.Winner = lichess.Ptr("white")
	r.include(game, "hero")
	game.Status = "outoftime"
	game.Winner = lichess.Ptr("black")
	r.include(game, "hero")
	game.Variant = "atomic"
	r.include(game, "hero")
	game.Status = "started"
	r.include(game, "hero")
	if r.Checked != 5 || r.Standard != 4 || r.Analyzed != 0 || len(r.Themes) != 2 ||
		r.Themes[0].Angle != "endgame" || r.Themes[1].Angle != "defensiveMove" || len(r.Themes[1].Games) != 1 {
		t.Fatalf("report = %+v", r)
	}
}

func TestReviewRejectsInvalidLimitsAndBrokenExports(t *testing.T) {
	for _, limit := range []int{9, 101} {
		if _, err := Review(context.Background(), nil, "hero", limit); err == nil {
			t.Errorf("accepted limit %d", limit)
		}
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, `{"id":"one"}`)
		fmt.Fprintln(w, "truncated")
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Review(context.Background(), client, "hero", 10); err == nil {
		t.Fatal("expected a stream error")
	}
}
