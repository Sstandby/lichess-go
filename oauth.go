package lichess

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"net/url"
	"strings"
)

// Authorization holds a pending OAuth login. Store it in a short-lived
// server-side session bound to the browser that started the login. Remove it
// from the session when processing the callback. Never send it to the browser.
type Authorization struct {
	ClientID    string
	RedirectURI string
	State       string
	Verifier    string
}

func randomKey() (string, error) {
	var buf [32]byte
	if _, err := rand.Read(buf[:]); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(buf[:]), nil
}

func challenge(verifier string) string {
	hash := sha256.Sum256([]byte(verifier))
	return base64.RawURLEncoding.EncodeToString(hash[:])
}

// Begin returns a browser redirect URL and a new PKCE session. Use the same
// configured redirect URI for every login, independent of request headers.
func (s OAuthService) Begin(clientID, redirectURI string, scopes ...string) (string, *Authorization, error) {
	redirect, err := url.Parse(redirectURI)
	if strings.TrimSpace(clientID) == "" || err != nil || !redirect.IsAbs() || redirect.Fragment != "" {
		return "", nil, errors.New("lichess: invalid client ID or redirect URI")
	}
	state, err := randomKey()
	if err != nil {
		return "", nil, err
	}
	verifier, err := randomKey()
	if err != nil {
		return "", nil, err
	}
	pending := &Authorization{ClientID: clientID, RedirectURI: redirectURI, State: state, Verifier: verifier}
	opts := OAuthAuthorizeOptions{ResponseType: "code", ClientID: clientID, RedirectURI: redirectURI,
		CodeChallengeMethod: "S256", CodeChallenge: challenge(verifier), State: &state}
	if len(scopes) > 0 {
		opts.Scope = Ptr(strings.Join(scopes, " "))
	}
	r := authorizationRequest(opts)
	return s.client.hosts[Main].BaseURL() + r.route + "?" + r.query.Encode(), pending, nil
}

// ErrInvalidState indicates a missing or mismatched OAuth callback state.
var ErrInvalidState = errors.New("lichess: invalid OAuth state")

// Exchange checks the callback state before sending the code and PKCE verifier.
func (s OAuthService) Exchange(ctx context.Context, pending Authorization, state, code string) (*OAuthTokenResponse, error) {
	if state == "" || subtle.ConstantTimeCompare([]byte(state), []byte(pending.State)) != 1 {
		return nil, ErrInvalidState
	}
	if code == "" || pending.Verifier == "" || pending.ClientID == "" || pending.RedirectURI == "" {
		return nil, errors.New("lichess: incomplete OAuth callback or session")
	}
	return s.Token(ctx, OAuthTokenForm{GrantType: "authorization_code", Code: code, CodeVerifier: pending.Verifier,
		ClientID: pending.ClientID, RedirectURI: pending.RedirectURI})
}

// Keep credentials out of standard formatted logs.
func (Authorization) String() string          { return "lichess.Authorization{redacted}" }
func (a Authorization) GoString() string      { return a.String() }
func (OAuthTokenResponse) String() string     { return "lichess.OAuthTokenResponse{redacted}" }
func (t OAuthTokenResponse) GoString() string { return t.String() }
func (Client) String() string                 { return "lichess.Client{redacted}" }
func (c Client) GoString() string             { return c.String() }
