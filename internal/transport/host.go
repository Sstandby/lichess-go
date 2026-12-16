// Package transport handles HTTP scheduling and response errors for one origin.
package transport

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Host serializes short requests and shares a rate limit across sessions.
type Host struct {
	base    string
	gate    chan struct{}
	retryAt time.Time // Only accessed while holding the gate.
}

// NewHost accepts HTTP only on loopback interfaces.
func NewHost(base string) (*Host, error) {
	u, err := url.Parse(base)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" {
		return nil, errors.New("lichess: invalid server URL")
	}
	local := u.Hostname() == "localhost" || net.ParseIP(u.Hostname()).IsLoopback()
	if u.Scheme != "https" && !(local && u.Scheme == "http") {
		return nil, errors.New("lichess: server requires HTTPS outside loopback")
	}

	return &Host{base: strings.TrimRight(u.String(), "/"), gate: make(chan struct{}, 1)}, nil
}

func (h *Host) BaseURL() string { return h.base }

func (h *Host) NewRequest(ctx context.Context, method, route string, args []string, body io.Reader) (*http.Request, error) {
	path, err := expand(route, args)
	if err != nil {
		return nil, err
	}
	return http.NewRequestWithContext(ctx, method, h.base+path, body)
}

// expand substitutes one escaped segment at a time, including before suffixes
// such as ".pgn". Substituted data is never reinterpreted as a placeholder.
func expand(route string, args []string) (string, error) {
	var b strings.Builder
	for _, arg := range args {
		if arg == "" || arg == "." || arg == ".." {
			return "", errors.New("invalid path parameter")
		}
		before, tail, ok := strings.Cut(route, "{")
		_, rest, closed := strings.Cut(tail, "}")
		if !ok || !closed {
			return "", errors.New("invalid route")
		}
		b.WriteString(before)
		b.WriteString(url.PathEscape(arg))
		route = rest
	}
	if strings.Contains(route, "{") {
		return "", errors.New("missing path parameter")
	}
	return b.String() + route, nil
}

// Do holds the gate until the caller closes the response. A live stream
// releases it at the headers so a bot can play while listening for moves.
func (h *Host) Do(c *http.Client, req *http.Request, stream bool) (*http.Response, error) {
	ctx := req.Context()
	// A canceled or rate-limited upload may still have a writer on the other end.
	// Once submitted, net/http takes over closing the body.
	submitted := false
	defer func() {
		if !submitted && req.Body != nil {
			req.Body.Close()
		}
	}()
	select {
	case h.gate <- struct{}{}:
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	release := func() { <-h.gate }
	if err := ctx.Err(); err != nil {
		release()
		return nil, err
	}
	if delay := time.Until(h.retryAt); delay > 0 {
		release()
		return nil, &StatusError{StatusCode: http.StatusTooManyRequests, RetryAfter: delay, Local: true}
	}
	submitted = true
	resp, err := c.Do(req)
	if err != nil {
		release()
		// Some operations carry tokens in the query. Omit the URL from errors.
		var ue *url.Error
		if errors.As(err, &ue) {
			err = ue.Err
		}
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		defer release()
		defer resp.Body.Close()
		e := statusError(resp)
		if resp.StatusCode == http.StatusTooManyRequests {
			h.retryAt = time.Now().Add(e.RetryAfter)
		}
		return nil, e
	}
	if stream {
		release()
	} else {
		resp.Body = &lockedBody{ReadCloser: resp.Body, release: release}
	}
	return resp, nil
}

type lockedBody struct {
	io.ReadCloser
	release func()
}

func (b *lockedBody) Close() error {
	defer b.release()
	return b.ReadCloser.Close()
}
