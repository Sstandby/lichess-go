package main

import (
	"fmt"
	"regexp"
	"slices"
	"strings"

	"go.yaml.in/yaml/v3"
)

var wordBoundary = regexp.MustCompile("([a-z0-9])([A-Z])")
var initialisms = map[string]string{
	"Id": "ID", "Ids": "IDs", "Url": "URL", "Urls": "URLs", "Uri": "URI", "Json": "JSON",
	"Tv": "TV", "Pgn": "PGN", "Fen": "FEN", "Uci": "UCI", "Fide": "FIDE", "Pv": "PV", "Pvs": "PVs",
	"Ok": "OK", "Ai": "AI", "Api": "API", "Dtz": "DTZ", "Dtc": "DTC", "Dtm": "DTM", "Dtw": "DTW",
	"Wtime": "WhiteTime", "Btime": "BlackTime", "Winc": "WhiteIncrement", "Binc": "BlackIncrement",
	"Wdraw": "WhiteDraw", "Bdraw": "BlackDraw", "Wtakeback": "WhiteTakeback", "Btakeback": "BlackTakeback",
	"Lm": "LM", "Wc": "WhiteClock", "Bc": "BlackClock",
	"Eco": "ECO", "San": "SAN", "Html": "HTML", "Ip": "IP", "Uuid": "UUID",
}

func exported(name string) string {
	words := wordBoundary.ReplaceAllString(name, "$1 $2")
	var b strings.Builder
	for _, s := range strings.FieldsFunc(words, func(r rune) bool { return r == ' ' || r == '_' || r == '-' || r == '.' || r == '/' }) {
		word := strings.ToUpper(s[:1]) + s[1:]
		if init, ok := initialisms[word]; ok {
			word = init
		}
		b.WriteString(word)
	}
	return b.String()
}

type models struct {
	*spec
	defs map[string]string
}

func (m *models) define(name, code string) {
	if prev, exists := m.defs[name]; exists && prev != code {
		panic("conflicting types for " + name)
	}
	m.defs[name] = code
}

func optional(t string) string {
	if strings.HasPrefix(t, "*") || strings.HasPrefix(t, "[]") || strings.HasPrefix(t, "map[") {
		return t
	}
	return "*" + t
}

// goType also names inline objects, so downstream code can construct
// request bodies and refer to nested response fields by type.
func (m *models) goType(s *schema, name string) string {
	// Both sides use GamePlayer so callers can process either color in the same function.
	switch name {
	case "GamePlayersWhite", "GamePlayersBlack":
		name = "GamePlayer"
	case "PuzzleBatchSolveRequestSolutionsItem":
		name = "PuzzleSolution"
	}
	if s.Ref != "" {
		return exported(s.name())
	}
	if _, nullable := s.Type.([]any); nullable {
		copy := *s
		copy.Type = s.kind()
		return optional(m.goType(&copy, name))
	}
	if len(s.AllOf) == 1 && len(s.Properties) == 0 {
		return m.goType(s.AllOf[0], name)
	}
	if len(s.OneOf) > 0 || len(s.AnyOf) > 0 {
		alts := slices.Concat(s.OneOf, s.AnyOf)
		nonNull := slices.DeleteFunc(alts, func(a *schema) bool { return a.kind() == "null" })
		if len(nonNull) == 1 {
			return optional(m.goType(nonNull[0], name))
		}
		if len(nonNull) > 0 && m.resolve(nonNull[0]).kind() == "string" {
			for _, a := range nonNull {
				if m.resolve(a).kind() != "string" {
					panic("mixed alternatives in " + name)
				}
			}
			return "string"
		}
		return m.object(s, name)
	}
	switch s.kind() {
	case "null":
		return "*struct{}"
	case "integer":
		return "int64"
	case "number":
		return "float64"
	case "boolean":
		return "bool"
	case "string":
		return "string"
	case "array":
		return "[]" + m.goType(s.Items, name+"Item")
	case "object":
		if s.Additional.Kind == yaml.MappingNode {
			var elem schema
			if err := s.Additional.Decode(&elem); err != nil {
				panic(err)
			}
			return "map[string]" + m.goType(&elem, name+"Value")
		}
		return m.object(s, name)
	}
	panic(fmt.Sprintf("unhandled schema %s (%v)", name, s.Type))
}

func (m *models) object(s *schema, name string) string {
	fields, required := m.fields(s)
	if len(fields) == 0 {
		panic("object without properties: " + name)
	}
	var b strings.Builder
	fmt.Fprintf(&b, "type %s struct {\n", name)
	for _, key := range keys(fields) {
		prop := fields[key]
		field := exported(key)
		typ := m.goType(prop, name+field)
		tag := key
		if !slices.Contains(required, key) {
			typ = optional(typ)
			tag += ",omitempty"
		}
		fmt.Fprintf(&b, "%s %s `json:%q`\n", field, typ, tag)
	}
	b.WriteString("}\n")
	m.define(name, b.String())
	return name
}

func (m *models) components() {
	for _, key := range keys(m.Components.Schemas) {
		s := m.Components.Schemas[key]
		name := exported(key)
		// Tagged TV events are decoded in events.go.
		if name == "TVFeed" {
			continue
		}
		// The initial record of a move stream can identify its tournament.
		if key == "MoveStreamEntry" {
			s.OneOf[0].Properties["tournamentId"] = &schema{Type: "string"}
		}
		// Lichess returns a boolean for inactive. API reference 2.0.187 lists an integer.
		if key == "FIDEPlayer" {
			if inactive := s.Properties["inactive"]; inactive != nil && inactive.kind() == "integer" {
				inactive.Type = "boolean"
			}
		}
		typ := m.goType(s, name)
		if typ == name {
			continue
		}
		def := "type " + name + " = " + typ + "\n"
		if typ == "string" && len(s.Enum) > 0 {
			def += "\nconst (\n"
			for _, value := range s.Enum {
				def += fmt.Sprintf("%s%s = %q\n", name, exported(value), value)
			}
			def += ")\n"
		}
		m.define(name, def)
	}
}

func (m *models) source() string {
	var b strings.Builder
	for _, key := range keys(m.defs) {
		b.WriteString(m.defs[key] + "\n")
	}
	return b.String()
}
