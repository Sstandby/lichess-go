package main

import (
	"cmp"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"slices"
	"strings"
)

type entry struct {
	binding
	file string
}

func (e entry) method() string { return e.group + "." + e.name }

// Read positions after gofmt so the index opens at the method declaration.
func methodLines() (map[string]int, error) {
	lines := map[string]int{}
	for _, file := range keys(files) {
		fset := token.NewFileSet()
		src, err := parser.ParseFile(fset, "../../"+file, nil, parser.SkipObjectResolution)
		if err != nil {
			return nil, err
		}
		for _, decl := range src.Decls {
			fn, ok := decl.(*ast.FuncDecl)
			if !ok || fn.Recv == nil {
				continue
			}
			id, ok := fn.Recv.List[0].Type.(*ast.Ident)
			if !ok {
				return nil, fmt.Errorf("expected a value receiver for %s", fn.Name.Name)
			}
			recv := id.Name
			key := strings.TrimSuffix(recv, "Service") + "." + fn.Name.Name
			lines[key] = fset.Position(fn.Pos()).Line
		}
	}
	return lines, nil
}

var formats = map[string]string{
	jsonType:                          "JSON",
	ndjson:                            "NDJSON",
	pgn:                               "PGN",
	textType:                          "Text",
	"application/vnd.lichess.v3+json": "JSON",
	"":                                "Empty",
}

func (m *models) writeIndex(entries []entry, ops, groups int) error {
	lines, err := methodLines()
	if err != nil {
		return err
	}
	if len(lines) != len(entries) {
		return fmt.Errorf("generated %d methods for %d bindings", len(lines), len(entries))
	}
	slices.SortFunc(entries, func(a, b entry) int { return cmp.Compare(a.method(), b.method()) })
	var doc strings.Builder
	fmt.Fprintf(&doc, "# API reference\n\n[Lichess %s](lichess.yaml) · %d operations · %d paths · %d Go methods · %d services\n\n", m.Info.Version, ops, len(m.Paths), len(entries), groups)
	doc.WriteString("Select a method to open its Go definition. Hover over its link to see the OpenAPI operation ID. The scopes column lists the permissions named in the [Lichess specification](https://lichess.org/api). A dash means no scope is listed. The request may still require a token.\n\n")
	var links []string
	var group string
	for _, e := range entries {
		if e.group != group {
			group = e.group
			links = append(links, fmt.Sprintf("[%s](#%s)", group, strings.ToLower(group)))
		}
	}
	doc.WriteString(strings.Join(links, " · ") + "\n")
	group = ""
	for _, e := range entries {
		if e.group != group {
			group = e.group
			fmt.Fprintf(&doc, "\n## %s\n\n", group)
			doc.WriteString("| Method | Endpoint | Response | OAuth scopes |\n|---|---|---|---|\n")
		}
		var scopes []string
		for _, security := range e.Security {
			for _, scope := range security["OAuth2"] {
				scopes = append(scopes, "`"+scope+"`")
			}
		}
		if len(scopes) == 0 {
			scopes = append(scopes, "—")
		}
		format := formats[e.accept]
		switch {
		case e.Method == "HEAD":
			format = "Headers"
		case e.ID == "oauth":
			format = "HTML"
		case e.name == "Seek":
			format = "Live connection"
		}
		line, ok := lines[e.method()]
		if !ok {
			return fmt.Errorf("missing declaration for %s", e.method())
		}
		fmt.Fprintf(&doc, "| [%s](../%s#L%d \"%s\") | `%s %s` | %s | %s |\n", e.name, e.file, line, e.ID, e.Method, e.Path, format, strings.Join(scopes, ", "))
	}
	return os.WriteFile("../../api/operations.md", []byte(doc.String()), 0644)
}
