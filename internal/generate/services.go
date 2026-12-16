package main

import (
	"fmt"
	"strings"
)

// applyOverrides records places where the endpoint descriptions define
// behavior more precisely than the machine-readable schema.
func (m *models) applyOverrides(o operation) {
	switch o.ID {
	case "apiUsersStatus":
		row := o.Responses["200"].Content[jsonType].Schema.Items
		row.Properties["playing"] = &schema{Ref: "#/components/schemas/PlayingStatus"}
		row.Properties["playingId"] = &schema{Type: "string"}
		row.Properties["signal"] = &schema{Type: "integer"}
		m.goType(row, "UserStatus")
	case "challengeCreate":
		// CreateStream owns this flag. Setting it on Create would block doJSON.
		delete(o.RequestBody.Content[formType].Schema.AllOf[1].Properties, "keepAliveStream")
	case "apiToken", "gameImport", "teamIdPmAll", "apiSwissScheduleNextRound":
		s := o.RequestBody.Content[formType].Schema
		s.Required = keys(s.Properties)
	}
}

func (m *models) method(b binding, defined map[string]bool) string {
	result, call := m.response(b)
	args, query, options := m.parameters(b)
	bodyArg, body := m.body(b)
	before, after, hasOpts := strings.Cut(args, ", opts ")
	args = before + bodyArg
	if hasOpts {
		args += ", opts " + after
	}
	var code strings.Builder
	if options != "" && !defined[b.base] {
		code.WriteString(options + "\n")
		defined[b.base] = true
	}
	description := methods[b.ID].description
	switch b.name {
	case "SeekCorrespondence":
		description = "creates a correspondence seek that stays active after the request ends."
	case "CreateStream":
		description = "keeps a challenge open until a player responds or the stream closes."
	}
	fmt.Fprintf(&code, "// %s %s\n", b.name, description)
	switch call {
	case "doRaw":
		if b.name == "Seek" {
			code.WriteString("// Closing the response cancels the seek.\n")
		} else {
			code.WriteString("// The caller must close the response body.\n")
		}
	default:
		if strings.HasPrefix(call, "doStream") {
			code.WriteString("// Iterate with All or close the stream after the last call to Next.\n")
		}
	}
	fmt.Fprintf(&code, "func (s %sService) %s(ctx context.Context%s) %s {\n", b.group, b.name, args, result)
	if b.ID == "oauth" {
		code.WriteString("return doRaw(ctx,s.client,authorizationRequest(opts))\n}\n\nfunc authorizationRequest(opts OAuthAuthorizeOptions) request{\n")
	}
	fmt.Fprintf(&code, "r:=request{\nop:%q,\nmethod:%q,\nserver:%s,\nroute:%q,\naccept:%q,\n}\n", b.ID, b.Method, b.server(), b.Path, b.accept)
	code.WriteString(query + body)
	if b.ID == "oauth" {
		return code.String() + "return r\n}\n"
	}
	fmt.Fprintf(&code, "return %s(ctx,s.client,r)\n}\n\n", call)
	return code.String()
}

func imports(code string) string {
	list := "import (\n"
	for _, pkg := range []string{"context", "fmt", "io", "net/http", "net/url", "strings"} {
		if strings.Contains(code, strings.TrimPrefix(pkg, "net/")+".") {
			list += fmt.Sprintf("%q\n", pkg)
		}
	}
	return list + ")\n\n"
}

type service struct {
	name    string
	purpose string
}

// Group related services in the same file without changing the import path.
var files = map[string][]service{
	"accounts_gen.go": {
		{"Account", "the signed-in player's profile and preferences"},
		{"FIDE", "FIDE records and rating history"},
		{"Messaging", "private messages"},
		{"OAuth", "browser sign-in and access tokens"},
		{"Relations", "following and blocking other players"},
		{"Server", "Lichess server metadata"},
		{"Users", "player profiles, rankings and activity"},
	},
	"analysis_gen.go": {
		{"Analysis", "cached position evaluations"},
		{"Explorer", "opening statistics from played games"},
		{"ExternalEngine", "remote engine registration and analysis jobs"},
		{"Tablebase", "endgame lookups"},
	},
	"broadcasts_gen.go": {
		{"Broadcasts", "live tournament relays and PGN feeds"},
		{"Studies", "study chapters, access controls and exports"},
	},
	"games_gen.go": {
		{"Games", "game imports, exports and live moves"},
		{"Puzzles", "training puzzles, dashboards and races"},
		{"TV", "featured games on Lichess TV"},
	},
	"play_gen.go": {
		{"Board", "playing through a connected board"},
		{"Bot", "playing from a bot account"},
		{"Challenges", "game invitations and clock controls"},
	},
	"tournaments_gen.go": {
		{"Arena", "arena tournaments and team battles"},
		{"BulkPairings", "scheduling batches of games"},
		{"Simuls", "simultaneous exhibitions"},
		{"Swiss", "Swiss tournaments and pairings"},
		{"Teams", "team membership, events and updates"},
	},
}

func (m *models) services(ops []operation) error {
	groups := map[string][]binding{}
	for _, o := range ops {
		m.applyOverrides(o)
		for _, b := range bindings(o) {
			groups[b.group] = append(groups[b.group], b)
		}
	}
	var index []entry
	defined := map[string]bool{}
	for _, file := range keys(files) {
		var src strings.Builder
		for _, service := range files[file] {
			name := service.name
			if len(groups[name]) == 0 {
				return fmt.Errorf("no methods for %s", name)
			}
			fmt.Fprintf(&src, "// %sService handles %s.\n", name, service.purpose)
			fmt.Fprintf(&src, "type %sService struct{client *Client}\n\n", name)
			for _, b := range groups[name] {
				src.WriteString(m.method(b, defined))
				index = append(index, entry{binding: b, file: file})
			}
		}
		if err := writeGo(file, imports(src.String())+src.String()); err != nil {
			return err
		}
	}
	if err := writeClient(keys(groups)); err != nil {
		return err
	}
	return m.writeIndex(index, len(ops), len(groups))
}

func writeClient(groups []string) error {
	var src strings.Builder
	src.WriteString("// Client shares connections across calls and is safe for concurrent use.\n// Create one with [NewClient] and use [Client.ForToken] for each user.\ntype Client struct{\n *settings\n token string\n\n")
	for _, name := range groups {
		fmt.Fprintf(&src, "%s %sService\n", name, name)
	}
	src.WriteString("}\n\nfunc bind(cfg *config)*Client{\n c:=&Client{settings:cfg.settings,token:cfg.token}\n")
	for _, name := range groups {
		fmt.Fprintf(&src, "c.%s=%sService{client:c}\n", name, name)
	}
	src.WriteString("return c\n}\n")
	return writeGo("services_gen.go", src.String())
}
