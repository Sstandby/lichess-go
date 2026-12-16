package main

import (
	"fmt"
	"strings"
)

const (
	jsonType = "application/json"
	ndjson   = "application/x-ndjson"
	pgn      = "application/x-chess-pgn"
	textType = "text/plain"
	formType = "application/x-www-form-urlencoded"
)

type binding struct {
	operation
	group, name, base, accept string
	schema                    *schema
}

// Some exports list PGN only in the Accept parameter. Give each format
// its own method so callers know the return type at compile time.
func bindings(o operation) []binding {
	group, name, ok := strings.Cut(methods[o.ID].name, ".")
	if !ok {
		panic("review public name for " + o.ID)
	}
	b := binding{operation: o, group: group, name: name, base: group + name}
	var content map[string]media
	for _, status := range keys(o.Responses) {
		if strings.HasPrefix(status, "2") {
			content = o.Responses[status].Content
			break
		}
	}
	for _, p := range o.Parameters {
		if p.In != "header" {
			continue
		}
		if p.Name != "Accept" || len(p.Schema.Enum) != 2 || p.Schema.Enum[0] != pgn {
			panic("review header in " + o.ID)
		}
		b.accept = p.Schema.Enum[1]
		b.schema = &schema{Ref: "#/components/schemas/GameJson"}
		raw := b
		raw.name += "PGN"
		raw.accept = pgn
		return []binding{b, raw}
	}
	switch o.ID {
	case "apiBoardSeek":
		b.accept = ndjson
		days := b
		days.name += "Correspondence"
		days.accept = jsonType
		days.schema = content[jsonType].Schema
		return []binding{b, days}
	case "challengeCreate":
		b.accept = jsonType
		b.schema = content[jsonType].Schema
		live := b
		live.name += "Stream"
		live.accept = ndjson
		return []binding{b, live}
	}
	if len(content) > 1 {
		panic("review response types for " + o.ID)
	}
	for media, v := range content {
		b.accept, b.schema = media, v.Schema
	}
	if o.ID == "apiStreamEvent" {
		bot := b
		bot.group = "Bot"
		return []binding{b, bot}
	}
	return []binding{b}
}

func (m *models) response(b binding) (result, call string) {
	switch {
	case b.Method == "HEAD":
		return "(http.Header,error)", "doHeaders"
	case b.accept == pgn || b.accept == textType || b.ID == "oauth" || b.name == "Seek":
		return "(io.ReadCloser,error)", "doRaw"
	case b.accept == "":
		return "error", "doEmpty"
	}
	var typ string
	switch b.ID {
	case "apiStreamEvent", "boardGameStream", "botGameStream":
		typ = "Event"
	case "apiPlayerAutocomplete":
		typ = "AutocompleteResult"
	case "apiUsersStatus":
		typ = "[]UserStatus"
	default:
		typ = m.goType(b.schema, b.base+"Response")
	}
	if b.accept == ndjson {
		// GameStream and MoveStream wrap the full stream in a schema array.
		if s := m.resolve(b.schema); s.kind() == "array" {
			typ = m.goType(s.Items, typ+"Item")
		}
		if b.ID == "challengeCreate" {
			typ = "ChallengeUpdate"
		}
		return "(*Stream[" + typ + "],error)", "doStream[" + typ + "]"
	}
	if b.accept != jsonType && b.accept != "application/vnd.lichess.v3+json" {
		panic("unknown response format: " + b.accept)
	}
	if elem, ok := strings.CutPrefix(typ, "[]"); ok {
		return "(" + typ + ",error)", "doList[" + elem + "]"
	}
	if elem, ok := strings.CutPrefix(typ, "map[string]"); ok {
		return "(" + typ + ",error)", "doMap[" + elem + "]"
	}
	if s := m.resolve(b.schema); s.kind() == "array" {
		return "(" + typ + ",error)", "doList[" + m.goType(s.Items, typ+"Item") + "]"
	}
	return fmt.Sprintf("(*%s,error)", typ), "doJSON[" + typ + "]"
}
