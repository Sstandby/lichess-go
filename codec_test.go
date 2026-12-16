package lichess

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestDecodeJSON(t *testing.T) {
	for _, tc := range []struct {
		data   string
		status int
		bad    bool
	}{
		{"42", 200, false},
		{"", 204, false},
		{"", 200, true},
		{"{", 200, true},
		{"1 2", 200, true},
		{"1 junk", 200, true},
	} {
		t.Run(fmt.Sprintf("%d_%s", tc.status, tc.data), func(t *testing.T) {
			c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.status)
				io.WriteString(w, tc.data)
			})
			got, err := doJSON[int](context.Background(), c, request{server: Main, route: "/"})
			if (err != nil) != tc.bad {
				t.Fatalf("unexpected decode result %v", err)
			}
			if tc.status == 204 && got != nil {
				t.Error("expected no data")
			}
			if !tc.bad && tc.status == 200 && (got == nil || *got != 42) {
				t.Fatal("bad value")
			}
		})
	}
}

func TestStream(t *testing.T) {
	long := strings.Repeat("a", 100000)
	for _, end := range []string{"", "bad\n\"not returned\""} {
		c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
			fmt.Fprintf(w, "\n \r\n%q\n\n%q\n%s", long, "ok", end)
		})
		s, err := doStream[string](context.Background(), c, request{server: Main, route: "/"})
		if err != nil {
			t.Fatal(err)
		}
		for _, want := range []string{long, "ok"} {
			if got, err := s.Next(); err != nil || got != want {
				t.Fatalf("unexpected record, err=%v", err)
			}
		}
		_, err = s.Next()
		if end == "" && err != io.EOF {
			t.Fatal(err)
		}
		if end != "" && (err == nil || !strings.Contains(err.Error(), "line 6")) {
			t.Fatalf("missing line number: %v", err)
		}
		if _, err := s.Next(); err != io.EOF {
			t.Error("stream continued after terminal error")
		}
		if err := s.Close(); err != nil {
			t.Fatal(err)
		}
	}
}

func TestLiveStreamAllowsOtherCallsAndCancellation(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/feed" {
			w.(http.Flusher).Flush()
			<-r.Context().Done()
		}
	})
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	s, err := doStream[int](ctx, c, request{server: Main, route: "/feed"})
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if err := doEmpty(ctx, c, request{server: Main, route: "/move"}); err != nil {
		t.Fatal(err)
	}
	cancel()
	if _, err := s.Next(); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}

func TestIterator(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, "1\n2\nbad\n")
	})
	for _, stopEarly := range []bool{true, false} {
		s, err := doStream[int](context.Background(), c, request{server: Main, route: "/"})
		if err != nil {
			t.Fatal(err)
		}
		n := 0
		for value, err := range s.All() {
			n++
			if n < 3 && (value != n || err != nil) {
				t.Fatalf("record %d: %v", n, err)
			}
			if n == 3 && err == nil {
				t.Error("suppressed parse error")
			}
			if stopEarly {
				break
			}
		}
		if !stopEarly && n != 3 {
			t.Fatalf("got %d records", n)
		}
		if _, err := s.Next(); err != io.EOF {
			t.Fatal("iteration did not close stream")
		}
	}
}

func TestCloseInterruptsStream(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		w.(http.Flusher).Flush()
		<-r.Context().Done()
	})
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	s, err := doStream[int](ctx, c, request{server: Main, route: "/"})
	if err != nil {
		t.Fatal(err)
	}
	result := make(chan error, 1)
	go func() { _, err := s.Next(); result <- err }()
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	if err := <-result; err == nil || ctx.Err() != nil {
		t.Fatal("Close did not interrupt stream")
	}
}
