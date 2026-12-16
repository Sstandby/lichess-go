//go:build integration

package integration_test

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	lichess "github.com/Sstandby/lichess-go"
)

// Keep private account fields and authorization headers out of test logs.
func TestLiveAccount(t *testing.T) {
	token := os.Getenv("LICHESS_TOKEN")
	if token == "" {
		t.Skip("set LICHESS_TOKEN to check your account")
	}
	c, err := lichess.NewClient(lichess.WithToken(token), lichess.WithUserAgent("lichess-go integration"))
	if err != nil {
		t.Fatal("invalid client configuration")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	profile, err := c.Account.Me(ctx)
	if err != nil {
		var api *lichess.APIError
		if errors.As(err, &api) {
			t.Fatalf("account request returned HTTP %d", api.StatusCode)
		}
		t.Fatalf("account request failed (%T)", err)
	}
	if profile == nil || profile.ID == "" || profile.Username == "" {
		t.Fatal("incomplete account response")
	}
}
