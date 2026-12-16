package lichess

import (
	"bytes"
	"encoding/json"
	"errors"
)

// AutocompleteResult holds the response selected by the object or exists flag.
type AutocompleteResult struct {
	Names  []string
	Users  []LightUserOnline `json:"result"`
	Exists *bool
}

func (r *AutocompleteResult) UnmarshalJSON(data []byte) error {
	data = bytes.TrimSpace(data)
	if len(data) == 0 {
		return errors.New("lichess: missing autocomplete result")
	}
	type result AutocompleteResult
	*r = AutocompleteResult{}
	switch data[0] {
	case '[':
		return json.Unmarshal(data, &r.Names)
	case '{':
		return json.Unmarshal(data, (*result)(r))
	default:
		return json.Unmarshal(data, &r.Exists)
	}
}

// PlayingStatus is a flag by default. When withGameMetas is requested,
// Lichess can send a game object instead.
type PlayingStatus struct {
	Active  bool   `json:"-"`
	ID      string `json:"id,omitempty"`
	Clock   string `json:"clock,omitempty"`
	Variant string `json:"variant,omitempty"`
}

func (p *PlayingStatus) UnmarshalJSON(data []byte) error {
	type status PlayingStatus
	*p = PlayingStatus{}
	if bytes.HasPrefix(bytes.TrimSpace(data), []byte("{")) {
		p.Active = true
		return json.Unmarshal(data, (*status)(p))
	}
	return json.Unmarshal(data, &p.Active)
}

func (p PlayingStatus) MarshalJSON() ([]byte, error) {
	type status PlayingStatus
	if p.ID == "" {
		return json.Marshal(p.Active)
	}
	return json.Marshal(status(p))
}
