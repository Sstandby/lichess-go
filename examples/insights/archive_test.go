package insights

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

func TestArchive(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if r.URL.Path != "/api/games/user/hero" || q.Get("until") != "1600000000000" || q.Get("max") != "2" || q.Get("perfType") != "rapid" || q.Has("analysed") || q.Get("ongoing") != "false" {
			t.Errorf("unexpected URL %v", r.URL)
		}
		for _, param := range []string{"moves", "clocks", "opening", "evals", "division", "finished"} {
			if q.Get(param) != "true" {
				t.Errorf("missing %s", param)
			}
		}
		const record = `{"id":"%s","status":"%s","speed":"%s","variant":"standard","moves":"e4 e5"}` + "\n"
		fmt.Fprintf(w, record, "one", "draw", "rapid")
		fmt.Fprintf(w, record, "other", "draw", "blitz")
		fmt.Fprintf(w, record, "one", "draw", "rapid")
		fmt.Fprintf(w, record, "live", "started", "rapid")
		fmt.Fprintf(w, record, "two", "resign", "rapid")
		fmt.Fprintln(w, "invalid data beyond limit")
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	var ids []string
	err = Archive(context.Background(), client, "hero", Filter{Speed: "rapid", Limit: 2, Until: lichess.Ptr(int64(1600000000000))}, func(g lichess.GameJSON) error {
		ids = append(ids, g.ID)
		return nil
	})
	if err != nil || !slices.Equal(ids, []string{"one", "two"}) {
		t.Fatalf("games %v, err %v", ids, err)
	}
	stop := errors.New("stop")
	err = Archive(context.Background(), client, "hero", Filter{Speed: "rapid", Limit: 2, Until: lichess.Ptr(int64(1600000000000))}, func(lichess.GameJSON) error { return stop })
	if !errors.Is(err, stop) {
		t.Fatalf("visitor error: %v", err)
	}
}

func TestArchiveRejectsInvalidFiltersBeforeRequest(t *testing.T) {
	for _, tc := range []struct {
		speed string
		limit int
	}{{"blitz", 0}, {"bullet", 501}, {"rapid,blitz", 100}} {
		if Archive(context.Background(), nil, "hero", Filter{Speed: tc.speed, Limit: tc.limit}, nil) == nil {
			t.Errorf("accepted %+v", tc)
		}
	}
}

func TestAllGames(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if q.Has("max") || q.Has("since") || q.Has("until") {
			t.Errorf("unexpected bound on export %v", r.URL)
		}
		const record = `{"id":"%d","status":"draw","speed":"%s","variant":"standard","moves":"e4 e5"}` + "\n"
		switch q.Get("perfType") {
		case "ultraBullet,bullet,blitz,rapid,classical,correspondence", "blitz":
		default:
			t.Errorf("unexpected speeds %v", q)
		}
		for i := 0; i < 502; i++ {
			fmt.Fprintf(w, record, i, "blitz")
		}
		fmt.Fprintf(w, record, 0, "blitz")
		fmt.Fprintf(w, record, 502, "rapid")
		fmt.Fprintf(w, record, 503, "unknown")
		fmt.Fprintln(w, `{"id":"variant","status":"draw","speed":"blitz","variant":"atomic","moves":"e4"}`)
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	for speed, want := range map[string]int{"blitz": 502, AllSpeeds: 503} {
		count := 0
		err := Archive(context.Background(), client, "hero", Filter{Speed: speed, All: true}, func(g lichess.GameJSON) error {
			count++
			return nil
		})
		if err != nil || count != want {
			t.Fatalf("%s returned %d games, want %d, err %v", speed, count, want, err)
		}
	}
}

func TestAllGamesCancellation(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, `{"id":"one","status":"draw","speed":"rapid","variant":"standard","moves":"e4"}`)
		w.(http.Flusher).Flush()
		<-r.Context().Done()
	}))
	defer server.Close()
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	err = Archive(ctx, client, "hero", Filter{Speed: "rapid", All: true}, func(lichess.GameJSON) error {
		cancel()
		return nil
	})
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("canceled stream returned %v", err)
	}
}

func TestConflictingLimits(t *testing.T) {
	if Archive(context.Background(), nil, "hero", Filter{Speed: "rapid", All: true, Limit: 100}, nil) == nil {
		t.Fatal("accepted conflicting limits")
	}
}
