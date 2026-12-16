package web

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

func TestProfile(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Header.Get("Authorization") {
		case "Bearer one":
			io.WriteString(w, `{"username":"Alice","id":"alice","email":"private"}`)
		case "Bearer two":
			io.WriteString(w, `{"username":"Bob","id":"bob"}`)
		case "Bearer old":
			w.WriteHeader(401)
		case "Bearer limit":
			w.WriteHeader(429)
		default:
			t.Error("unknown session")
		}
	}))
	defer upstream.Close()
	c, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, upstream.URL))
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		token string
		code  int
		want  string
	}{
		{"", 401, "Sign in"},
		{"one", 200, "Alice"},
		{"two", 200, "Bob"},
		{"old", 401, "Sign in"},
		{"limit", 429, "later"},
	} {
		w := httptest.NewRecorder()
		h := Profile(c, func(r *http.Request) string { return tc.token })
		h.ServeHTTP(w, httptest.NewRequest("GET", "/me", nil))
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.want) || strings.Contains(w.Body.String(), "private") {
			t.Fatalf("wrong response: %d", w.Code)
		}
		if w.Code == 429 && w.Header().Get("Retry-After") != "60" {
			t.Error("missing Retry-After")
		}
	}
}
