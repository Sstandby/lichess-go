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

func TestProfileCommand(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/user/new" {
			io.WriteString(w, `{"id":"new","username":"New"}`)
			return
		}
		io.WriteString(w, `{"id":"alice","username":"Alice","perfs":{"rapid":{"rating":1820,"games":18}}}`)
	}))
	defer upstream.Close()
	c, err := lichess.NewClient(lichess.WithServerURL(lichess.Main, upstream.URL))
	if err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]string{"alice": "1820 rating", "new": "No rapid games"} {
		result, err := profile(context.Background(), c, name)
		if err != nil || !strings.Contains(result, want) {
			t.Fatal(result, err)
		}
	}
}
