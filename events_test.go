package lichess

import (
	"encoding/json"
	"testing"
)

func TestEvents(t *testing.T) {
	var e Event
	for _, s := range []string{`{"type":"gameStart","game":{"gameId":"test"}}`, `{"type":"gameState","moves":"e2e4"}`, `{"t":"fen","d":{"lm":"a2a4"}}`, `{"type":"new","value":1}`} {
		if err := json.Unmarshal([]byte(s), &e); err != nil {
			t.Fatal(err)
		}
		switch v := e.Data.(type) {
		case *GameStartEvent:
			if v.Game.GameID != "test" {
				t.Fatal(v)
			}
		case *GameStateEvent:
			if v.Moves != "e2e4" {
				t.Fatal(v)
			}
		case *TVFeedFEN:
			if v.D.LM != "a2a4" {
				t.Fatal(v)
			}
		case json.RawMessage:
			if e.Type != "new" || string(v) != s {
				t.Fatal("lost unknown event")
			}
		default:
			t.Fatalf("unexpected event %T", v)
		}
	}
	if err := json.Unmarshal([]byte("{}"), &e); err == nil {
		t.Fatal("accepted untagged event")
	}
}

func TestUserVariants(t *testing.T) {
	var result AutocompleteResult
	for _, s := range []string{`["alice"]`, `{"result":[{"id":"alice"}]}`, `false`} {
		if err := json.Unmarshal([]byte(s), &result); err != nil {
			t.Fatal(err)
		}
	}
	if result.Names != nil || result.Users != nil || result.Exists == nil || *result.Exists {
		t.Fatal(result)
	}
	var status PlayingStatus
	for _, s := range []string{`true`, `{"id":"test","clock":"3+2","variant":"standard"}`, `false`} {
		if err := json.Unmarshal([]byte(s), &status); err != nil {
			t.Fatal(err)
		}
		data, err := json.Marshal(status)
		if err != nil || string(data) != s {
			t.Fatalf("%s: %v", data, err)
		}
	}
}
