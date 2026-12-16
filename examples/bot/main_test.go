package main

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

func TestWatch(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" {
			t.Error("unexpected write")
		}
		switch r.URL.Path {
		case "/api/stream/event":
			io.WriteString(w, `{"type":"gameStart","game":{"gameId":"abc"}}

{"type":"gameFinish","game":{"gameId":"abc"}}`)
		case "/api/bot/game/stream/abc":
			io.WriteString(w, `{"type":"gameState","moves":"d2d4","status":"started"}`)
		default:
			t.Error("unknown feed")
		}
	}))
	defer upstream.Close()
	c, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, upstream.URL))
	if err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]string{"": "Game started abc\nGame finished abc", "abc": "Moves d2d4"} {
		var out strings.Builder
		if err := watch(context.Background(), c, id, &out); err != nil || !strings.Contains(out.String(), want) {
			t.Fatal(out.String(), err)
		}
	}
}
