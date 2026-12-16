package titledwins

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

func TestVictory(t *testing.T) {
	hero := lichess.GamePlayer{User: &lichess.LightUser{ID: "hero", Title: lichess.Ptr(lichess.TitleGM)}}
	rival := lichess.GamePlayer{User: &lichess.LightUser{ID: "rival", Title: lichess.Ptr(lichess.TitleWIM)}}
	for _, tc := range []struct {
		winner       *string
		white, black lichess.GamePlayer
		want         bool
	}{
		{lichess.Ptr("white"), hero, rival, true},
		{lichess.Ptr("black"), rival, hero, true},
		{lichess.Ptr("black"), hero, rival, false},
		{nil, hero, rival, false},
		{lichess.Ptr("white"), hero, lichess.GamePlayer{}, false},
		{lichess.Ptr("white"), hero, lichess.GamePlayer{User: &lichess.LightUser{ID: "computer", Title: lichess.Ptr("BOT")}}, false},
		{lichess.Ptr("white"), hero, lichess.GamePlayer{User: &lichess.LightUser{ID: "untitled"}}, false},
	} {
		game := lichess.GameJSON{ID: "game", Winner: tc.winner, Players: lichess.GamePlayers{White: tc.white, Black: tc.black}}
		w, ok := victory(game, "Hero")
		if ok != tc.want || ok && (w.Opponent != "rival" || w.Title != "WIM" || w.Color != *tc.winner) {
			t.Errorf("victory = %+v, %t, expected match %t", w, ok, tc.want)
		}
	}
}

func TestScanContinuesAcrossTiedTimestamps(t *testing.T) {
	const record = `{"id":"%d","createdAt":1700000000000,"winner":"white","players":{"white":{"user":{"id":"hero"}},"black":{"user":{"id":"rival","title":"IM"}}}}`
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if r.URL.Path != "/api/games/user/hero" || q.Get("moves") != "false" || q.Get("finished") != "true" || r.Header.Get("Accept") != "application/x-ndjson" {
			t.Errorf("unexpected export %s", r.URL)
		}
		switch {
		case q.Get("max") == "100" && !q.Has("until"):
			for i := 0; i < 100; i++ {
				fmt.Fprintf(w, record+"\n", i)
			}
		case q.Get("until") == "1700000000001" && !q.Has("max"):
			fmt.Fprintf(w, record+"\n", 99)
			fmt.Fprintf(w, record+"\n", 100)
			fmt.Fprintln(w, `{"id":"draw","createdAt":1699999999999}`)
		default:
			t.Errorf("unexpected query %s", r.URL)
		}
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	var cursor Cursor
	var checked, wins int
	report := func(b Batch) error { cursor = b.Cursor; checked += b.Checked; wins += len(b.Wins); return nil }
	more, err := Scan(context.Background(), client, "hero", nil, report)
	if err != nil || !more || checked != 100 || wins != 100 {
		t.Fatalf("first scan: %v %v %d %d", err, more, checked, wins)
	}
	more, err = Scan(context.Background(), client, "hero", &cursor, report)
	if err != nil || more || checked != 102 || wins != 101 || strings.Join(cursor.IDs, ",") != "draw" {
		t.Fatalf("continuation: %v %v %d %d %+v", err, more, checked, wins, cursor)
	}
}

func TestScanReportsPartialResultsOnFailure(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, `{"id":"first","createdAt":1700000000000}`)
		fmt.Fprintln(w, "broken")
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	var partial Batch
	_, err = Scan(context.Background(), client, "hero", nil, func(b Batch) error { partial = b; return nil })
	if err == nil || partial.Checked != 1 {
		t.Fatalf("partial batch %+v, error %v", partial, err)
	}
}
