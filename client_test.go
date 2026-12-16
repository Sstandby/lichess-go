package lichess

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func testClient(t *testing.T, h http.HandlerFunc, options ...Option) *Client {
	t.Helper()
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	for _, s := range []Server{Main, Explorer, Tablebase, Engine} {
		options = append(options, WithServerURL(s, srv.URL))
	}
	c, err := NewClient(options...)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func TestRequest(t *testing.T) {
	c, err := NewClient(WithToken("private"), WithUserAgent("test-app"))
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range []Server{Main, Explorer, Tablebase, Engine} {
		r := request{
			op:     "test",
			server: s,
			method: "GET",
			route:  "/x/{id}.pgn",
			args:   []string{"a/b?# %"},
			query:  url.Values{"fen": {"a+b c"}},
			accept: "text/plain",
		}
		req, err := c.build(context.Background(), r)
		if err != nil {
			t.Fatal(err)
		}
		if got, want := req.URL.String(), string(s)+"/x/a%2Fb%3F%23%20%25.pgn?fen=a%2Bb+c"; got != want {
			t.Errorf("got %q, want %q", got, want)
		}
		want := ""
		if s == Main || s == Explorer {
			want = "Bearer private"
		}
		if req.Header.Get("Authorization") != want || req.Header.Get("User-Agent") != "test-app" || req.Header.Get("Accept") != "text/plain" {
			t.Errorf("incorrect headers for %s", s)
		}
	}
}

func TestBadOptions(t *testing.T) {
	opts := []Option{
		nil,
		WithToken("a\nb"),
		WithUserAgent(""),
		WithHTTPClient(nil),
		WithServerURL("invalid", "https://example.org"),
		WithServerURL(Main, "http://example.org"),
		WithServerURL(Main, "https://user@example.org"),
		WithServerURL(Main, "https://example.org?secret"),
	}
	for i, opt := range opts {
		if _, err := NewClient(opt); err == nil {
			t.Errorf("accepted option %d", i)
		}
	}
}

func TestCooldownSharedWithoutReplay(t *testing.T) {
	var hits atomic.Int32
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(429)
		io.WriteString(w, `{"error":"slow down"}`)
	})
	other, err := c.ForToken("second")
	if err != nil {
		t.Fatal(err)
	}
	for i, client := range []*Client{c, other} {
		_, err := client.send(context.Background(), request{method: "POST", server: Main, op: "move", route: "/move"}, false)
		var e *APIError
		if !errors.As(err, &e) || e.StatusCode != 429 || e.Local != (i > 0) || e.RetryAfter <= 0 || e.RetryAfter > time.Minute {
			t.Fatalf("unexpected limit: %+v", e)
		}
		if i == 0 && e.Message != "slow down" {
			t.Error("lost API message")
		}
	}
	if hits.Load() != 1 {
		t.Fatal("replayed a request")
	}
}

func TestRedirectRejected(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/first" {
			t.Error("followed redirect")
		}
		http.Redirect(w, r, "/other", http.StatusTemporaryRedirect)
	}, WithToken("private"))
	_, err := c.send(context.Background(), request{method: "GET", route: "/first", server: Main}, false)
	var e *APIError
	if !errors.As(err, &e) || e.StatusCode != 307 {
		t.Fatal(err)
	}
}

func TestConcurrentAccounts(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/guest" {
			if r.Header.Get("Authorization") != "" {
				t.Error("leaked credentials")
			}
		} else if r.Header.Get("Authorization") != "Bearer "+strings.TrimPrefix(r.URL.Path, "/") {
			t.Error("crossed account credentials")
		}
	})
	var wg sync.WaitGroup
	for i := 0; i < 30; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			token := []string{"one", "two", ""}[i%3]
			user, err := c.ForToken(token)
			if err != nil {
				t.Error(err)
				return
			}
			if token == "" {
				token = "guest"
			}
			resp, err := user.send(context.Background(), request{method: "GET", route: "/" + token, server: Main}, false)
			if err != nil {
				t.Error(err)
				return
			}
			resp.Body.Close()
		}()
	}
	wg.Wait()
}

func TestCancelQueuedRequest(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {})
	r := request{server: Main, route: "/x", method: "GET"}
	resp, err := c.send(context.Background(), r, false)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := c.send(ctx, r, false); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestTransportErrorHidesQuery(t *testing.T) {
	fail := errors.New("offline")
	c, err := NewClient(WithHTTPClient(&http.Client{Transport: roundTripFunc(func(*http.Request) (*http.Response, error) { return nil, fail })}))
	if err != nil {
		t.Fatal(err)
	}
	_, err = c.send(context.Background(), request{method: "GET", server: Main, route: "/abc", query: url.Values{"token1": {"secret"}}}, false)
	if !errors.Is(err, fail) || strings.Contains(err.Error(), "secret") {
		t.Fatal("unsafe transport error")
	}
}

func TestFallbackTimeoutAndRecovery(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/account" {
			<-r.Context().Done()
			return
		}
		io.WriteString(w, `{"id":"alice"}`)
	}, WithRequestTimeout(20*time.Millisecond))
	if _, err := c.Account.Me(context.Background()); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("timeout: %v", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if _, err := c.Users.Get(ctx, "alice", nil); err != nil {
		t.Fatal(err)
	}
	if _, err := NewClient(WithRequestTimeout(-1)); err == nil {
		t.Fatal("negative timeout")
	}
}

func TestRejectedUploadClosesPipe(t *testing.T) {
	c, err := NewClient()
	if err != nil {
		t.Fatal(err)
	}
	reader, writer := io.Pipe()
	defer writer.Close()
	if err := c.ExternalEngine.Submit(context.Background(), "", reader); err == nil {
		t.Fatal("accepted invalid path")
	}
	if _, err := reader.Read(nil); !errors.Is(err, io.ErrClosedPipe) {
		t.Fatal("leaked reader")
	}
}

func TestServerCooldownIsIndependent(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/account" {
			w.Header().Set("Retry-After", "90")
			w.WriteHeader(429)
			return
		}
		io.WriteString(w, `{"category":"draw","moves":[]}`)
	})
	_, err := c.Account.Me(context.Background())
	var api *APIError
	if !errors.As(err, &api) || api.RetryAfter != 90*time.Second {
		t.Fatal(err)
	}
	data, err := c.Tablebase.Standard(context.Background(), "board", nil)
	if err != nil || data.Category != "draw" {
		t.Fatal("unrelated server was blocked")
	}
}
