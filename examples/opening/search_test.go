package opening

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

func testClient(t *testing.T, handler http.HandlerFunc) *lichess.Client {
	t.Helper()
	server := httptest.NewServer(handler)
	t.Cleanup(server.Close)
	client, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	return client
}

func TestFind(t *testing.T) {
	client := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if q.Get("nb") != "30" || q.Get("moves") != "true" || q.Get("clocks") != "false" {
			t.Errorf("unexpected query %s", r.URL.RawQuery)
		}
		switch r.URL.Path {
		case "/api/tv/blitz":
			fmt.Fprintln(w, `{"id":"later","variant":"standard","status":"started","moves":"e4 c5 Nf3"}
{"id":"short","variant":"standard","status":"started","moves":"e4"}
{"id":"different","variant":"standard","status":"started","moves":"e4 c6"}
{"id":"prefix","variant":"standard","status":"started","moves":"e4 c5+"}
{"id":"over","variant":"standard","status":"mate","moves":"e4 c5"}
{"id":"other","variant":"atomic","status":"started","moves":"e4 c5"}
{"id":"hidden","variant":"standard","status":"started"}
{"id":"empty","variant":"standard","status":"started","moves":""}`)
		case "/api/tv/rapid":
			fmt.Fprintln(w, `{"id":"later","variant":"standard","status":"started","moves":"e4 c5 Nf3 d6"}
{"id":"exact","variant":"standard","status":"started","moves":"e4 c5"}`)
		default:
			t.Errorf("unexpected path %s", r.URL.Path)
		}
	})
	result, err := Find(context.Background(), client, []string{"blitz", "rapid"}, []string{"e4", "c5"})
	if err != nil {
		t.Fatal(err)
	}
	if result.Checked != 5 || len(result.Matches) != 2 || result.Matches[0].ID != "later" || result.Matches[1].ID != "exact" {
		t.Fatalf("unexpected result %+v", result)
	}
}

func TestFindStopsOnError(t *testing.T) {
	for _, status := range []int{http.StatusOK, http.StatusTooManyRequests} {
		client := testClient(t, func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/api/tv/blitz" {
				t.Errorf("unexpected request to %s", r.URL.Path)
			}
			w.WriteHeader(status)
			fmt.Fprintln(w, "invalid stream")
		})
		channels := []string{"blitz", "rapid"}
		_, err := Find(context.Background(), client, channels, []string{"e4"})
		if err == nil {
			t.Fatal("expected a stream or HTTP error")
		}
		var api *lichess.APIError
		if status == 429 && (!errors.As(err, &api) || api.StatusCode != status) {
			t.Fatalf("missing rate limit error: %v", err)
		}
	}
}

func TestFindRejectsEmptyInput(t *testing.T) {
	client := testClient(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected request") })
	if _, err := Find(context.Background(), client, []string{"blitz"}, nil); err == nil {
		t.Error("accepted an empty line")
	}
	if _, err := Find(context.Background(), client, nil, []string{"e4"}); err == nil {
		t.Error("accepted an empty channel list")
	}
}
