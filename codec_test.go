package lichess

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"testing"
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
