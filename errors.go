package lichess

import (
	"fmt"
	"net/http"
	"time"
)

// APIError describes a failed HTTP call. Message may contain user data and
// is deliberately omitted from Error. Use errors.As to inspect details.
type APIError struct {
	Operation  string
	StatusCode int
	Message    string
	RetryAfter time.Duration
	Local      bool // The client rejected the call during a 429 cooldown.
}

func (e *APIError) Error() string {
	return fmt.Sprintf("lichess %s: HTTP %d %s", e.Operation, e.StatusCode, http.StatusText(e.StatusCode))
}
