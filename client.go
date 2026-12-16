package lichess

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/Sstandby/lichess-go/internal/transport"
)

// Server identifies an independent Lichess API origin.
type Server string

const (
	Main      Server = "https://lichess.org"
	Explorer  Server = "https://explorer.lichess.org"
	Tablebase Server = "https://tablebase.lichess.org"
	Engine    Server = "https://engine.lichess.ovh"
)

type config struct {
	*settings
	token string
}

type settings struct {
	httpClient http.Client
	timeout    time.Duration
	agent      string
	hosts      map[Server]*transport.Host
}

// Option configures a new client.
type Option func(*config) error

// WithToken sets the bearer token for the main and explorer servers.
func WithToken(token string) Option {
	return func(c *config) error {
		if strings.ContainsAny(token, " \t\r\n") {
			return errors.New("lichess: invalid token")
		}
		c.token = token
		return nil
	}
}

// WithUserAgent identifies your application to Lichess.
func WithUserAgent(agent string) Option {
	return func(c *config) error {
		if strings.TrimSpace(agent) == "" || strings.ContainsAny(agent, "\r\n") {
			return errors.New("lichess: invalid user agent")
		}
		c.agent = agent
		return nil
	}
}

// WithRequestTimeout sets the fallback deadline for ordinary calls, including
// time spent queued. The default is 30 seconds. An explicit context deadline
// takes precedence. Streams, raw bodies and engine long polls use the caller's
// context. Pass zero to disable the fallback.
func WithRequestTimeout(timeout time.Duration) Option {
	return func(c *config) error {
		if timeout < 0 {
			return errors.New("lichess: negative request timeout")
		}
		c.timeout = timeout
		return nil
	}
}

func (c *Client) bounded(ctx context.Context, r request) (context.Context, context.CancelFunc) {
	_, hasDeadline := ctx.Deadline()
	if !hasDeadline && c.timeout > 0 && r.op != "apiExternalEngineAcquire" && r.op != "apiExternalEngineSubmit" {
		return context.WithTimeout(ctx, c.timeout)
	}
	return ctx, func() {}
}

// WithHTTPClient copies the client's settings except cookies and redirects.
// Its transport is shared. A nonzero Timeout also applies to live streams.
func WithHTTPClient(client *http.Client) Option {
	return func(c *config) error {
		if client == nil {
			return errors.New("lichess: nil HTTP client")
		}
		c.httpClient.Transport = client.Transport
		c.httpClient.Timeout = client.Timeout
		return nil
	}
}

// WithServerURL overrides one server for a trusted deployment or local test.
// Main and Explorer overrides receive the configured bearer token.
func WithServerURL(server Server, base string) Option {
	return func(c *config) error {
		if _, ok := c.hosts[server]; !ok {
			return errors.New("lichess: unknown server")
		}
		h, err := transport.NewHost(base)
		if err != nil {
			return err
		}
		c.hosts[server] = h
		return nil
	}
}

// NewClient creates an anonymous client by default. Requests never follow
// redirects, which could forward credentials or replay a submitted action.
func NewClient(options ...Option) (*Client, error) {
	c := &config{settings: &settings{
		agent:   "lichess-go",
		timeout: 30 * time.Second,
		hosts:   make(map[Server]*transport.Host),
	}}
	for _, server := range []Server{Main, Explorer, Tablebase, Engine} {
		h, err := transport.NewHost(string(server))
		if err != nil {
			return nil, err
		}
		c.hosts[server] = h
	}
	for _, option := range options {
		if option == nil {
			return nil, errors.New("lichess: nil option")
		}
		if err := option(c); err != nil {
			return nil, err
		}
	}
	c.httpClient.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	return bind(c), nil
}

// ForToken returns a client with independent credentials sharing the same
// connections and per-server rate limits. An empty token removes authentication.
func (c *Client) ForToken(token string) (*Client, error) {
	next := &config{settings: c.settings}
	if err := WithToken(token)(next); err != nil {
		return nil, err
	}
	return bind(next), nil
}

type request struct {
	op, method, route   string
	server              Server
	args                []string
	query               url.Values
	accept, contentType string
	body                io.Reader
}

// Login and token exchange must work even if the current token has expired.
func (r request) usesBearerToken() bool {
	switch r.op {
	case "oauth", "apiToken", "tokenTest":
		return false
	}
	return r.server == Main || r.server == Explorer
}

func (c *Client) build(ctx context.Context, r request) (*http.Request, error) {
	req, err := c.hosts[r.server].NewRequest(ctx, r.method, r.route, r.args, r.body)
	if err != nil {
		return nil, fmt.Errorf("lichess %s: %w", r.op, err)
	}
	req.URL.RawQuery = r.query.Encode()
	req.Header.Set("User-Agent", c.agent)
	if r.accept != "" {
		req.Header.Set("Accept", r.accept)
	}
	if r.contentType != "" {
		req.Header.Set("Content-Type", r.contentType)
	}
	if c.token != "" && r.usesBearerToken() {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	return req, nil
}

func (c *Client) send(ctx context.Context, r request, stream bool) (*http.Response, error) {
	req, err := c.build(ctx, r)
	if err != nil {
		if body, ok := r.body.(io.Closer); ok {
			body.Close()
		}
		return nil, err
	}
	resp, err := c.hosts[r.server].Do(&c.httpClient, req, stream)
	if err == nil {
		return resp, nil
	}
	var status *transport.StatusError
	if errors.As(err, &status) {
		return nil, &APIError{
			Operation:  r.op,
			StatusCode: status.StatusCode,
			Message:    status.Message,
			RetryAfter: status.RetryAfter,
			Local:      status.Local,
		}
	}
	return nil, fmt.Errorf("lichess %s: %w", r.op, err)
}
