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
