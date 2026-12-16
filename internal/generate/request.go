package main

import (
	"fmt"
	"slices"
	"strings"
)

var servers = map[string]string{
	"https://lichess.org":           "Main",
	"https://explorer.lichess.org":  "Explorer",
	"https://tablebase.lichess.org": "Tablebase",
	"https://engine.lichess.ovh":    "Engine",
}

func (b binding) server() string {
	if len(b.Servers) == 0 {
		return "Main"
	}
	server, ok := servers[b.Servers[0].URL]
	if !ok {
		panic("review new server for " + b.ID)
	}
	return server
}

func variable(name string) string {
	switch name {
	case "id":
		return "id"
	case "v":
		return "enabled"
	case "fen":
		return "fen"
	case "q":
		return "query"
	}
	return strings.ReplaceAll(name, "Id", "ID")
}

func (m *models) parameters(b binding) (args, code, options string) {
	var paths, fields, opts []string
	for _, p := range b.Parameters {
		key := p.Name
		v := variable(key)
		switch p.In {
		case "path":
			if key == "accept" {
				args += ", accept bool"
				paths = append(paths, "yesNo(accept)")
			} else {
				typ := m.goType(p.Schema, b.base+exported(key))
				args += ", " + v + " " + typ
				if typ != "string" {
					v = "fmt.Sprint(" + v + ")"
				}
				paths = append(paths, v)
			}
		case "query":
			typ := m.goType(p.Schema, b.base+exported(key))
			if key == "ids" {
				typ = "[]string"
			}
			field := exported(key)
			if p.Required && b.ID != "oauth" {
				args += ", " + v + " " + typ
				if typ == "[]string" {
					code += fmt.Sprintf("setCSV(r.query,%q,%s)\n", key, v)
				} else {
					code += fmt.Sprintf("setValue(r.query,%q,%s)\n", key, v)
				}
			} else {
				set := "setOptional"
				if strings.HasPrefix(typ, "[]") {
					set = "setCSV"
				} else if p.Required {
					set = "setValue"
				} else {
					typ = optional(typ)
				}
				fields = append(fields, field+" "+typ)
				if b.ID == "apiUserCurrentGame" && b.accept == pgn && key == "pgnInJson" {
					continue
				}
				opts = append(opts, fmt.Sprintf("%s(r.query,%q,opts.%s)", set, key, field))
			}
		case "header": // handled in bindings
		default:
			panic("unknown parameter location " + p.In)
		}
	}
	// The current-game cache can ignore Accept. Use explicit defaults to
	// give each format its own URL, reserving pgnInJson for JSON exports.
	if b.ID == "apiUserCurrentGame" {
		if b.accept == pgn {
			code += "r.query.Set(\"tags\",\"true\")\n"
		} else {
			code += "r.query.Set(\"pgnInJson\",\"false\")\n"
		}
	}
	if len(opts) > 0 {
		name := b.base + "Options"
		options = "type " + name + " struct{\n" + strings.Join(fields, "\n") + "\n}\n"
		if b.ID == "oauth" {
			args += ", opts " + name
			code += strings.Join(opts, "\n") + "\n"
		} else {
			args += ", opts *" + name
			code += "if opts!=nil{\n" + strings.Join(opts, "\n") + "\n}\n"
		}
	}
	if code != "" {
		code = "r.query=url.Values{}\n" + code
	}
	if len(paths) > 0 {
		code = "r.args=[]string{" + strings.Join(paths, ",") + "}\n" + code
	}
	return args, code, options
}

// formCode flattens nested Play Framework form fields, including the
// clock.limit and conditions.* keys that are already dotted in the spec.
func (m *models) formCode(s *schema, prefix, value string) string {
	props, required := m.fields(s)
	var code string
	for _, key := range keys(props) {
		prop := m.resolve(props[key])
		arg := value + "." + exported(key)
		wire := prefix + key
		opt := !slices.Contains(required, key)
		switch prop.kind() {
		case "object":
			nested := m.formCode(prop, wire+".", arg)
			if opt {
				nested = "if " + arg + "!=nil{\n" + nested + "}\n"
			}
			code += nested
		case "array":
			code += fmt.Sprintf("for _,v:=range %s{form.Add(%q,fmt.Sprint(v))}\n", arg, wire+"[]")
		default:
			fn := "setValue"
			if opt {
				fn = "setOptional"
			}
			code += fmt.Sprintf("%s(form,%q,%s)\n", fn, wire, arg)
		}
	}
	return code
}

func (m *models) body(b binding) (args, code string) {
	content := b.RequestBody.Content
	if len(content) == 0 {
		return "", ""
	}
	if len(content) != 1 {
		panic("review request body for " + b.ID)
	}
	mediaType := keys(content)[0]
	s := content[mediaType].Schema
	switch mediaType {
	case textType:
		if b.ID == "apiExternalEngineSubmit" || b.ID == "broadcastPush" {
			return ", body io.Reader", "r.contentType=\"text/plain\"\nr.body=body\n"
		}
		param := "ids"
		if b.ID == "tokenTest" {
			param = "tokens"
		}
		return ", " + param + " []string", "r.contentType=\"text/plain\"\nr.body=strings.NewReader(strings.Join(" + param + ",\",\"))\n"
	case jsonType:
		return ", body " + m.goType(s, b.base+"Request"), "if err:=r.json(body);err!=nil{return nil,err}\n"
	case formType:
		args = ", body " + m.goType(s, b.base+"Form")
		code = "form:=url.Values{}\n" + m.formCode(s, "", "body")
		if b.ID == "challengeCreate" && b.accept == ndjson {
			code += "form.Set(\"keepAliveStream\",\"true\")\n"
		}
		code += "r.form(form)\n"
		return args, code
	}
	panic("unsupported request body " + mediaType)
}
