// Package web serves a signed-in user’s Lichess profile.
package web

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"

	lichess "github.com/Sstandby/lichess-go"
)

// Profile serves the account ID and username for the current session.
// tokenFor looks up the token on the server and returns "" for guests.
func Profile(base *lichess.Client, tokenFor func(*http.Request) string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "private, no-store")
		token := tokenFor(r)
		if token == "" {
			http.Error(w, "Sign in to see your profile.", http.StatusUnauthorized)
			return
		}
		user, err := base.ForToken(token)
		if err != nil {
			http.Error(w, "Your session is invalid.", http.StatusUnauthorized)
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		profile, err := user.Account.Me(ctx)
		if err != nil {
			var api *lichess.APIError
			switch {
			case errors.Is(err, context.DeadlineExceeded):
				http.Error(w, "Lichess took too long to respond.", http.StatusGatewayTimeout)
			case errors.As(err, &api) && api.StatusCode == 429:
				seconds := (api.RetryAfter + time.Second - 1) / time.Second
				w.Header().Set("Retry-After", strconv.FormatInt(int64(seconds), 10))
				http.Error(w, "Try again later.", http.StatusTooManyRequests)
			case errors.As(err, &api) && api.StatusCode == 401:
				http.Error(w, "Sign in again.", http.StatusUnauthorized)
			default:
				http.Error(w, "Could not reach Lichess.", http.StatusBadGateway)
			}
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"id": profile.ID, "username": profile.Username})
	})
}
