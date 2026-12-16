package transport

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// StatusError reports a server rejection or a request blocked by a previous 429.
type StatusError struct {
	StatusCode int
	Message    string
	RetryAfter time.Duration
	Local      bool // The client rejected the call during a 429 cooldown.
}

func (e *StatusError) Error() string {
	return fmt.Sprintf("HTTP %d %s", e.StatusCode, http.StatusText(e.StatusCode))
}

func statusError(resp *http.Response) *StatusError {
	e := &StatusError{StatusCode: resp.StatusCode}
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	var detail struct{ Error, Message string }
	if json.Unmarshal(data, &detail) == nil && (detail.Error != "" || detail.Message != "") {
		e.Message = detail.Error
		if e.Message == "" {
			e.Message = detail.Message
		}
	} else {
		e.Message = strings.TrimSpace(string(data))
	}
	e.RetryAfter = retryAfter(resp.Header.Get("Retry-After"), time.Now())
	if e.StatusCode == 429 && e.RetryAfter <= 0 {
		e.RetryAfter = time.Minute
	}
	return e
}

func retryAfter(s string, now time.Time) time.Duration {
	if n, err := strconv.ParseInt(s, 10, 32); err == nil && n > 0 {
		return time.Duration(n) * time.Second
	}
	if t, err := http.ParseTime(s); err == nil && t.After(now) {
		return t.Sub(now)
	}
	return 0
}
