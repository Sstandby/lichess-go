package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"reflect"
	"slices"
	"strconv"
	"strings"
	"testing"

	lichess "github.com/Sstandby/lichess-go"
)

// The transport never opens a socket, even for destructive operations.
type capture struct {
	request *http.Request
	status  int
	data    []byte
}

func (c *capture) RoundTrip(r *http.Request) (*http.Response, error) {
	c.request = r
	return &http.Response{StatusCode: c.status, Header: make(http.Header), Body: io.NopCloser(bytes.NewReader(c.data))}, nil
}

// sample populates every optional field, including booleans and zero values,
// to catch query and form fields accidentally lost during generation.
func sample(typ reflect.Type) reflect.Value {
	v := reflect.New(typ).Elem()
	switch typ.Kind() {
	case reflect.String:
		v.SetString("sample")
	case reflect.Int64:
		v.SetInt(12)
	case reflect.Pointer:
		v.Set(reflect.New(typ.Elem()))
		v.Elem().Set(sample(typ.Elem()))
	case reflect.Slice:
		v.Set(reflect.Append(v, sample(typ.Elem())))
	case reflect.Struct:
		for i := 0; i < v.NumField(); i++ {
			v.Field(i).Set(sample(v.Field(i).Type()))
		}
	case reflect.Interface:
		v.Set(reflect.ValueOf(strings.NewReader("body")))
	}
	return v
}

func (d *spec) verifyRequest(t *testing.T, b binding, r *http.Request) {
	t.Helper()
	server := "https://lichess.org"
	if len(b.Servers) > 0 {
		server = b.Servers[0].URL
	}
	path := b.Path
	for _, p := range b.Parameters {
		switch p.In {
		case "path":
			value := "sample"
			if p.Schema.kind() == "integer" {
				value = "12"
			}
			if p.Name == "accept" {
				value = "no"
			}
			path = strings.ReplaceAll(path, "{"+p.Name+"}", value)
		case "query":
			if b.ID == "apiUserCurrentGame" && b.accept == pgn && p.Name == "pgnInJson" {
				if r.URL.Query().Has(p.Name) {
					t.Error("PGN export included a JSON-only flag")
				}
				continue
			}
			if !r.URL.Query().Has(p.Name) {
				t.Errorf("missing query parameter %s", p.Name)
			}
		case "header":
			if !slices.Contains(p.Schema.Enum, r.Header.Get(p.Name)) {
				t.Errorf("unknown %s header", p.Name)
			}
		}
	}
	if got := r.URL.Scheme + "://" + r.URL.Host + r.URL.EscapedPath(); got != server+path || r.Method != b.Method {
		t.Errorf("got %s %s, want %s %s", r.Method, got, b.Method, server+path)
	}
	if r.Header.Get("Accept") != b.accept {
		t.Errorf("wrong Accept %q", r.Header.Get("Accept"))
	}
	for media, content := range b.RequestBody.Content {
		if r.Header.Get("Content-Type") != media || r.Body == nil {
			t.Fatalf("missing %s body", media)
		}
		props, _ := d.fields(content.Schema)
		switch media {
		case formType:
			if err := r.ParseForm(); err != nil {
				t.Fatal(err)
			}
			for name, prop := range props {
				if name == "keepAliveStream" && b.name == "Create" {
					continue
				}
				if d.resolve(prop).kind() == "object" {
					continue
				}
				if d.resolve(prop).kind() == "array" {
					name += "[]"
				}
				if !r.PostForm.Has(name) {
					t.Errorf("missing form field %s", name)
				}
			}
		case jsonType:
			var body map[string]json.RawMessage
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			for name := range props {
				if _, ok := body[name]; !ok {
					t.Errorf("missing JSON field %s", name)
				}
			}
		}
	}
}

func (d *spec) fixtures(t *testing.T, b binding) map[string][]byte {
	t.Helper()
	out := map[string][]byte{}
	for status, r := range b.Responses {
		if !strings.HasPrefix(status, "2") {
			continue
		}
		for format, content := range r.Content {
			for name, ex := range content.Examples {
				media := format
				if name == pgn || name == jsonType || name == ndjson {
					media = name
				}
				if (media == pgn) != (b.accept == pgn) {
					continue
				}
				if b.ID == "apiBoardSeek" && media != b.accept {
					continue
				}
				if ex.Ref != "" {
					ref := strings.TrimPrefix(ex.Ref, "#/components/examples/")
					var ok bool
					ex, ok = d.Components.Examples[ref]
					if !ok {
						t.Fatalf("missing example %s", ref)
					}
				}
				if v, ok := ex.Value.(string); ok {
					out[name] = []byte(v)
					continue
				}
				rows := []any{ex.Value}
				if list, ok := ex.Value.([]any); ok && b.accept == ndjson {
					rows = list
				}
				var buf bytes.Buffer
				for _, row := range rows {
					if err := json.NewEncoder(&buf).Encode(row); err != nil {
						t.Fatal(err)
					}
				}
				out[name] = buf.Bytes()
			}
		}
	}
	if len(out) == 0 {
		// Endpoints with no example either return a bodyless response or
		// one of these response shapes.
		value := map[string]string{
			"boardGameBerserk":            `{"ok":true}`,
			"botAccountUpgrade":           `{"ok":true}`,
			"apiToken":                    `{"access_token":"test","expires_in":3600,"token_type":"Bearer"}`,
			"apiTournamentTeamBattlePost": `{"id":"team-battle","nbPlayers":4}`,
			"oauth":                       "<html></html>",
		}[b.ID]
		if value == "" && b.schema != nil {
			t.Fatalf("%s needs a fixture", b.ID)
		}
		out["synthetic"] = []byte(value)
	}
	return out
}

func (d *spec) exercise(t *testing.T, b binding, data []byte) {
	t.Helper()
	var fake capture
	fake.data = data
	for _, status := range keys(b.Responses) {
		if strings.HasPrefix(status, "2") {
			fake.status, _ = strconv.Atoi(status)
			break
		}
	}
	client, err := lichess.NewClient(lichess.WithHTTPClient(&http.Client{Transport: &fake}))
	if err != nil {
		t.Fatal(err)
	}
	method := reflect.ValueOf(client).Elem().FieldByName(b.group).MethodByName(b.name)
	if !method.IsValid() {
		t.Fatal("missing method")
	}
	args := []reflect.Value{reflect.ValueOf(context.Background())}
	for i := 1; i < method.Type().NumIn(); i++ {
		args = append(args, sample(method.Type().In(i)))
	}
	results := method.Call(args)
	if err := results[len(results)-1].Interface(); err != nil {
		t.Fatal(err)
	}
	if fake.request == nil {
		t.Fatal("no HTTP request")
	}
	d.verifyRequest(t, b, fake.request)
	if len(results) == 1 {
		return
	}
	value := results[0]
	if closer, ok := value.Interface().(io.Closer); ok {
		defer closer.Close()
	}
	if next := value.MethodByName("Next"); next.IsValid() {
		for {
			row := next.Call(nil)
			if err := row[1].Interface(); err != nil {
				if err != io.EOF {
					t.Fatal(err)
				}
				break
			}
		}
	} else if raw, ok := value.Interface().(io.Reader); ok {
		got, err := io.ReadAll(raw)
		if err != nil || !bytes.Equal(got, data) {
			t.Fatalf("raw body changed, err=%v", err)
		}
	}
}

func TestAllOperations(t *testing.T) {
	d, err := readSpec()
	if err != nil {
		t.Fatal(err)
	}
	ops, err := d.operations()
	if err != nil {
		t.Fatal(err)
	}
	methods, examples := 0, 0
	for _, o := range ops {
		for _, b := range bindings(o) {
			methods++
			for label, data := range d.fixtures(t, b) {
				examples++
				t.Run(fmt.Sprintf("%s.%s/%s", b.group, b.name, label), func(t *testing.T) { d.exercise(t, b, data) })
			}
		}
	}
	if methods != 204 || examples < 229 {
		t.Errorf("review method or fixture coverage")
	}
	t.Logf("%d operations, %d methods, %d cases", len(ops), methods, examples)
}
