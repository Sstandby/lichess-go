package lichess

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"reflect"
	"strings"
	"testing"
)

func TestClientIdentityAndFormats(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/account":
			if r.Header.Get("Authorization") != "Bearer second" {
				t.Error("wrong session")
			}
			io.WriteString(w, `{"id":"alice","username":"Alice","perfs":{"rapid":{"rating":1810}}}`)
		case "/api/users/status":
			if q := r.URL.Query(); q.Get("ids") != "alice,bob" || q.Get("withGameMetas") != "true" || q.Has("withSignal") {
				t.Error(q)
			}
			io.WriteString(w, `[{"id":"alice","playing":{"id":"abcdefgh","clock":"3+2","variant":"standard"}}]`)
		case "/api/games/user/alice":
			if r.Header.Get("Accept") != "application/x-ndjson" || r.URL.RawQuery != "clocks=false&max=1" {
				t.Error("bad export options")
			}
			io.WriteString(w, "\n"+`{"id":"abcdefgh","rated":true}`+"\n")
		case "/game/export/abcdefgh":
			if r.Header.Get("Accept") != "application/x-chess-pgn" {
				t.Error("missing PGN accept")
			}
			io.WriteString(w, "1. e4 e5 *")
		case "/api/study/abc.pgn":
			if r.Method != "HEAD" {
				t.Error("expected HEAD")
			}
			w.Header().Set("Last-Modified", "Wed, 10 Dec 2025 12:00:00 GMT")
			w.WriteHeader(204)
		default:
			t.Errorf("unexpected URL %s", r.URL)
		}
	}, WithToken("first"))
	ctx := context.Background()
	second, err := c.ForToken("second")
	if err != nil {
		t.Fatal(err)
	}
	profile, err := second.Account.Me(ctx)
	if err != nil || profile.Username != "Alice" || profile.Perfs.Rapid.Rating != 1810 {
		t.Fatalf("profile: %v", err)
	}
	users, err := c.Users.Status(ctx, []string{"alice", "bob"}, &UsersStatusOptions{WithGameMetas: Ptr(true)})
	if err != nil || len(users) != 1 || users[0].Playing.ID != "abcdefgh" {
		t.Fatalf("status: %v", err)
	}
	games, err := c.Games.ByUser(ctx, "alice", &GamesByUserOptions{Clocks: Ptr(false), Max: Ptr(int64(1))})
	if err != nil {
		t.Fatal(err)
	}
	defer games.Close()
	game, err := games.Next()
	if err != nil || game.ID != "abcdefgh" || !game.Rated {
		t.Fatalf("game: %v", err)
	}
	body, err := c.Games.ExportPGN(ctx, game.ID, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer body.Close()
	pgn, err := io.ReadAll(body)
	if err != nil || string(pgn) != "1. e4 e5 *" {
		t.Fatal("unexpected PGN")
	}
	headers, err := c.Studies.Headers(ctx, "abc")
	if err != nil || headers.Get("Last-Modified") == "" {
		t.Fatal("missing study metadata")
	}
}

func TestCurrentGameCacheKeys(t *testing.T) {
	// A shared cache can serve the first representation for every Accept header.
	cache := make(map[string]string)
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		key := r.URL.RequestURI()
		if _, ok := cache[key]; !ok {
			cache[key] = `{"id":"abcdefgh"}`
			if r.Header.Get("Accept") == "application/x-chess-pgn" {
				cache[key] = "1. e4 e5 *"
			}
		}
		io.WriteString(w, cache[key])
	})
	ctx := context.Background()
	for _, opts := range []*GamesCurrentOptions{nil, {Tags: Ptr(false), PGNInJSON: Ptr(true)}} {
		game, err := c.Games.Current(ctx, "alice", opts)
		if err != nil || game.ID != "abcdefgh" {
			t.Fatalf("unexpected current game: %v", err)
		}
		body, err := c.Games.CurrentPGN(ctx, "alice", opts)
		if err != nil {
			t.Fatal(err)
		}
		pgn, err := io.ReadAll(body)
		body.Close()
		if err != nil || string(pgn) != "1. e4 e5 *" {
			t.Fatalf("expected PGN, got %q: %v", pgn, err)
		}
	}
}

func TestFIDESearchInactiveFlag(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `[
			{"id":1,"name":"Smith, A","federation":"ENG"},
			{"id":2,"name":"Smith, B","federation":"ENG","inactive":true},
			{"id":3,"name":"Smith, C","federation":"ENG","inactive":false}
		]`)
	})
	players, err := c.FIDE.Search(context.Background(), "Smith")
	if err != nil {
		t.Fatal(err)
	}
	if len(players) != 3 {
		t.Fatalf("got %d players, want 3", len(players))
	}
	for i, want := range []*bool{nil, Ptr(true), Ptr(false)} {
		if !reflect.DeepEqual(players[i].Inactive, want) {
			t.Errorf("unexpected inactive flag for player %d", players[i].ID)
		}
	}
}

func TestWriteRequests(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Error("expected POST")
		}
		switch r.URL.Path {
		case "/api/challenge/alice":
			want := url.Values{"clock.limit": {"180"}, "clock.increment": {"0"}, "rated": {"false"}, "keepAliveStream": {"true"}}
			if err := r.ParseForm(); err != nil || !reflect.DeepEqual(r.PostForm, want) {
				t.Errorf("form: %v", r.PostForm)
			}
			io.WriteString(w, "{\"id\":\"abc\"}\n{\"done\":\"accepted\"}\n")
			return
		case "/api/bot/game/abc/chat":
			if r.PostFormValue("text") != "Hi + & ☺" || r.PostFormValue("room") != "player" {
				t.Error("incorrect chat body")
			}
		case "/api/bot/game/abc/move/e2e4":
			if r.URL.Query().Get("offeringDraw") != "false" {
				t.Error("dropped false")
			}
		case "/api/board/game/abc/draw/no":
		case "/api/users":
			data, _ := io.ReadAll(r.Body)
			if string(data) != "one,two" || r.Header.Get("Content-Type") != "text/plain" {
				t.Error("bad CSV request")
			}
			io.WriteString(w, `[{"id":"one"},{"id":"two"}]`)
			return
		case "/api/puzzle/batch/mate":
			var v map[string][]map[string]any
			if err := json.NewDecoder(r.Body).Decode(&v); err != nil || len(v["solutions"]) != 1 || v["solutions"][0]["win"] != false {
				t.Error("incorrect puzzle body")
			}
		case "/broadcast/new":
			if r.PostFormValue("info.timeZone") != "UTC" || r.PostFormValue("name") != "Tour" || len(r.PostForm["tiebreaks[]"]) != 2 {
				t.Error("invalid nested form")
			}
		default:
			t.Errorf("unexpected URL %s", r.URL)
		}
		io.WriteString(w, `{"ok":true}`)
	})
	ctx := context.Background()
	s, err := c.Challenges.CreateStream(ctx, "alice", ChallengesCreateForm{ClockLimit: Ptr(int64(180)), ClockIncrement: Ptr(int64(0)), Rated: Ptr(false)})
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if item, err := s.Next(); err != nil || item.ID != "abc" {
		t.Fatal("missing challenge")
	}
	if item, err := s.Next(); err != nil || item.Done != "accepted" {
		t.Fatal("missing outcome")
	}
	if _, err := c.Bot.SendChat(ctx, "abc", BotSendChatForm{Room: "player", Text: "Hi + & ☺"}); err != nil {
		t.Fatal(err)
	}
	if _, err := c.Bot.Move(ctx, "abc", "e2e4", &BotMoveOptions{OfferingDraw: Ptr(false)}); err != nil {
		t.Fatal(err)
	}
	if _, err := c.Board.Draw(ctx, "abc", false); err != nil {
		t.Fatal(err)
	}
	if users, err := c.Users.ByIDs(ctx, []string{"one", "two"}, nil); err != nil || len(users) != 2 {
		t.Fatal("missing users")
	}
	solution := PuzzleSolution{ID: Ptr("x"), Win: Ptr(false)}
	if _, err := c.Puzzles.Solve(ctx, "mate", PuzzleBatchSolveRequest{Solutions: []PuzzleSolution{solution}}, nil); err != nil {
		t.Fatal(err)
	}
	if _, err := c.Broadcasts.Create(ctx, BroadcastForm{Name: "Tour", Info: &BroadcastTourInfo{TimeZone: Ptr("UTC")}, Tiebreaks: []string{"AOB", "ARO"}}); err != nil {
		t.Fatal(err)
	}
}

func TestSpecialServers(t *testing.T) {
	c := testClient(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/lichess":
			q := r.URL.Query()
			if r.Header.Get("Authorization") == "" || q.Get("ratings") != "0,1800" || q.Get("speeds") != "blitz,rapid" || q.Get("fen") != "a/b + ?" {
				t.Error("incorrect explorer request")
			}
			io.WriteString(w, `{"white":4}`)
		case "/api/external-engine/work":
			if r.Header.Get("Authorization") != "" {
				t.Error("unexpected credentials")
			}
			w.WriteHeader(204)
		case "/api/external-engine/work/job":
			text, err := io.ReadAll(r.Body)
			if err != nil || string(text) != "bestmove e2e4\n" {
				t.Error("unexpected engine output")
			}
		default:
			t.Error("unexpected route")
		}
	}, WithToken("local"))
	ctx := context.Background()
	if _, err := c.Explorer.Lichess(ctx, &ExplorerLichessOptions{Speeds: []string{"blitz", "rapid"}, Ratings: []int64{0, 1800}, FEN: Ptr("a/b + ?")}); err != nil {
		t.Fatal(err)
	}
	if job, err := c.ExternalEngine.Acquire(ctx, ExternalEngineAcquireRequest{ProviderSecret: "abc"}); job != nil || err != nil {
		t.Fatal("unexpected job on 204")
	}
	if err := c.ExternalEngine.Submit(ctx, "job", strings.NewReader("bestmove e2e4\n")); err != nil {
		t.Fatal(err)
	}
}
