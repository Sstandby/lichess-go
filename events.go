package lichess

import (
	"encoding/json"
	"errors"
)

// Event is an incoming account, game or TV notification. Use a type
// switch on Data to handle individual messages. New event types retain
// their original JSON as json.RawMessage.
type Event struct {
	Type string
	Data any
}

func (e *Event) UnmarshalJSON(data []byte) error {
	var tag struct {
		Type string `json:"type"`
		T    string `json:"t"`
	}
	if err := json.Unmarshal(data, &tag); err != nil {
		return err
	}
	if tag.Type == "" {
		tag.Type = tag.T
	}
	next := Event{Type: tag.Type}
	switch tag.Type {
	case "gameStart":
		next.Data = new(GameStartEvent)
	case "gameFinish":
		next.Data = new(GameFinishEvent)
	case "challenge":
		next.Data = new(ChallengeEvent)
	case "challengeCanceled":
		next.Data = new(ChallengeCanceledEvent)
	case "challengeDeclined":
		next.Data = new(ChallengeDeclinedEvent)
	case "gameFull":
		next.Data = new(GameFullEvent)
	case "gameState":
		next.Data = new(GameStateEvent)
	case "chatLine":
		next.Data = new(ChatLineEvent)
	case "opponentGone":
		next.Data = new(OpponentGoneEvent)
	case "featured":
		next.Data = new(TVFeedFeatured)
	case "fen":
		next.Data = new(TVFeedFEN)
	case "":
		return errors.New("lichess: missing event type")
	default:
		next.Data = append(json.RawMessage(nil), data...)
		*e = next
		return nil
	}
	if err := json.Unmarshal(data, next.Data); err != nil {
		return err
	}
	*e = next
	return nil
}

func (e Event) MarshalJSON() ([]byte, error) { return json.Marshal(e.Data) }

// TVFeed identifies an Event whose Data is *TVFeedFeatured or *TVFeedFEN.
type TVFeed = Event

// ChallengeUpdate is the initial challenge or its final disposition.
type ChallengeUpdate struct {
	ChallengeJSON
	Done string `json:"done,omitempty"`
}
