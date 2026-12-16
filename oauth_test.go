package lichess

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"
)

func TestPKCE(t *testing.T) {
	// RFC 7636 Appendix B.
	if challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk") != "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" {
		t.Fatal("S256 mismatch")
	}
	var count atomic.Int32
	var pending *Authorization
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		count.Add(1)
		if r.Method != "POST" || r.URL.Path != "/api/token" || r.Header.Get("Authorization") != "" {
			t.Error("invalid token request")
		}
		for k, v := range map[string]string{"grant_type": "authorization_code", "client_id": "app", "redirect_uri": pending.RedirectURI, "code": "a+b", "code_verifier": pending.Verifier} {
			if r.PostFormValue(k) != v {
				t.Errorf("wrong %s", k)
			}
		}
		io.WriteString(w, `{"access_token":"sensitive","expires_in":3600,"token_type":"Bearer"}`)
	}, WithToken("sensitive"))
	login, pending, err := c.OAuth.Begin("app", "https://example.org/callback?x=1", "board:play", "challenge:read")
	if err != nil {
		t.Fatal(err)
	}
	u, err := url.Parse(login)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	if u.Path != "/oauth" || len(pending.Verifier) != 43 || strings.Contains(login, pending.Verifier) || q.Get("state") != pending.State || q.Get("scope") != "board:play challenge:read" || q.Get("code_challenge_method") != "S256" || q.Get("code_challenge") != challenge(pending.Verifier) {
		t.Fatal("invalid PKCE redirect")
	}
	_, another, err := c.OAuth.Begin("app", pending.RedirectURI)
	if err != nil || another.State == pending.State || another.Verifier == pending.Verifier {
		t.Fatal("reused PKCE session")
	}
	ctx := context.Background()
	if _, err := c.OAuth.Exchange(ctx, *pending, "wrong", "a+b"); !errors.Is(err, ErrInvalidState) {
		t.Fatal(err)
	}
	if _, err := c.OAuth.Exchange(ctx, *pending, pending.State, ""); err == nil {
		t.Fatal("accepted empty code")
	}
	token, err := c.OAuth.Exchange(ctx, *pending, pending.State, "a+b")
	if err != nil || token.AccessToken != "sensitive" || count.Load() != 1 {
		t.Fatal("unexpected exchange result")
	}
	for _, obj := range []any{c, pending, token} {
		log := fmt.Sprintf("%v %+v %#v", obj, obj, obj)
		if strings.Contains(log, "sensitive") || strings.Contains(log, pending.Verifier) {
			t.Fatal("credential in formatted output")
		}
	}
}
