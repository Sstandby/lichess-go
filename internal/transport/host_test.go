package transport

import (
	"net/http"
	"testing"
	"time"
)

func TestExpandRejectsInvalidSegments(t *testing.T) {
	for _, v := range []string{"", ".", ".."} {
		if _, err := expand("/{id}", []string{v}); err == nil {
			t.Errorf("accepted %q", v)
		}
	}
}

func TestRetryAfter(t *testing.T) {
	now := time.Now().UTC().Truncate(time.Second)
	for _, s := range []string{"42", now.Add(42 * time.Second).Format(http.TimeFormat)} {
		if retryAfter(s, now) != 42*time.Second {
			t.Errorf("Retry-After %q", s)
		}
	}
}
