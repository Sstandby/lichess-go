// Command generate builds the public Go bindings from the pinned OpenAPI file.
// It intentionally supports the subset of OpenAPI used by Lichess.
package main

import (
	"fmt"
	"maps"
	"os"
	"slices"
	"strings"

	"go.yaml.in/yaml/v3"
)

type spec struct {
	Info       struct{ Version string }
	Paths      map[string]map[string]yaml.Node
	Components struct {
		Schemas    map[string]*schema
		Parameters map[string]parameter
		Examples   map[string]example
	}
}

type schema struct {
	Ref         string `yaml:"$ref"`
	Type        any
	Properties  map[string]*schema
	Additional  yaml.Node `yaml:"additionalProperties"`
	Items       *schema
	Required    []string
	Enum        []string
	OneOf       []*schema `yaml:"oneOf"`
	AnyOf       []*schema `yaml:"anyOf"`
	AllOf       []*schema `yaml:"allOf"`
	Format      string
	Description string
}

type parameter struct {
	Ref      string `yaml:"$ref"`
	Name, In string
	Required bool
	Schema   *schema
}
type example struct {
	Ref   string `yaml:"$ref"`
	Value any
}
type media struct {
	Schema   *schema
	Examples map[string]example
}
type body struct {
	Required bool
	Content  map[string]media
}

type operation struct {
	ID           string `yaml:"operationId"`
	Summary      string
	Tags         []string
	Parameters   []parameter
	Servers      []struct{ URL string }
	RequestBody  body `yaml:"requestBody"`
	Responses    map[string]body
	Security     []map[string][]string
	Method, Path string `yaml:"-"`
}

func readSpec() (*spec, error) {
	data, err := os.ReadFile("../../api/lichess.yaml")
	if err != nil {
		return nil, err
	}
	var d spec
	if err := yaml.Unmarshal(data, &d); err != nil {
		return nil, err
	}
	return &d, nil
}

func keys[V any](m map[string]V) []string { return slices.Sorted(maps.Keys(m)) }

func (d *spec) operations() ([]operation, error) {
	var ops []operation
	seen := map[string]bool{}
	for _, path := range keys(d.Paths) {
		item := d.Paths[path]
		var common []parameter
		if node, ok := item["parameters"]; ok {
			if err := node.Decode(&common); err != nil {
				return nil, err
			}
		}
		for _, method := range keys(item) {
			if method == "parameters" {
				continue
			}
			var o operation
			node := item[method]
			if err := node.Decode(&o); err != nil {
				return nil, err
			}
			if o.ID == "" || seen[o.ID] {
				return nil, fmt.Errorf("%s %s: missing or duplicate operationId %q", method, path, o.ID)
			}
			seen[o.ID] = true
			o.Path, o.Method = path, strings.ToUpper(method)
			o.Parameters = slices.Concat(common, o.Parameters)
			for i, p := range o.Parameters {
				if p.Ref != "" {
					ref, ok := d.Components.Parameters[strings.TrimPrefix(p.Ref, "#/components/parameters/")]
					if !ok {
						return nil, fmt.Errorf("%s: unknown parameter %s", o.ID, p.Ref)
					}
					o.Parameters[i] = ref
				}
			}
			ops = append(ops, o)
		}
	}
	return ops, nil
}

func (s *schema) name() string { return strings.TrimPrefix(s.Ref, "#/components/schemas/") }

func (d *spec) resolve(s *schema) *schema {
	if s.Ref == "" {
		return s
	}
	ref := d.Components.Schemas[s.name()]
	if ref == nil {
		panic("unknown schema " + s.Ref)
	}
	return ref
}

func (s *schema) kind() string {
	switch t := s.Type.(type) {
	case string:
		return t
	case []any:
		for _, part := range t {
			if part != "null" {
				return part.(string)
			}
		}
	}
	if s.Properties != nil || s.Additional.Kind == yaml.MappingNode || len(s.AllOf) > 0 {
		return "object"
	}
	return ""
}

// fields flattens composition. A union requires only fields that are
// required by every alternative. A null branch makes the value nullable.
func (d *spec) fields(s *schema) (map[string]*schema, []string) {
	s = d.resolve(s)
	fields := make(map[string]*schema)
	required := slices.Clone(s.Required)
	for _, part := range s.AllOf {
		f, r := d.fields(part)
		maps.Copy(fields, f)
		required = append(required, r...)
	}
	for i, part := range slices.Concat(s.OneOf, s.AnyOf) {
		f, r := d.fields(part)
		for name, prop := range f {
			prev, ok := fields[name]
			switch {
			case !ok:
				fields[name] = prop
			case (prev.kind() == "null") != (prop.kind() == "null"):
				fields[name] = &schema{OneOf: []*schema{prev, prop}}
			}
		}
		if i == 0 {
			required = append(required, r...)
		} else {
			required = slices.DeleteFunc(required, func(k string) bool { return !slices.Contains(r, k) })
		}
	}
	maps.Copy(fields, s.Properties)
	return fields, required
}
