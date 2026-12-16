package main

import (
	"slices"
	"testing"
)

func TestContract(t *testing.T) {
	d, err := readSpec()
	if err != nil {
		t.Fatal(err)
	}
	ops, err := d.operations()
	if err != nil {
		t.Fatal(err)
	}
	if len(ops) != 192 || len(d.Paths) != 178 || len(d.Components.Schemas) != 185 {
		t.Fatalf("review changed contract: %d operations, %d paths, %d schemas", len(ops), len(d.Paths), len(d.Components.Schemas))
	}
	for _, o := range ops {
		if o.ID == "apiTournamentUpdate" && (len(o.Parameters) != 1 || o.Parameters[0].Name != "id") {
			t.Fatal("path parameters were dropped")
		}
	}
	fields, required := d.fields(d.Components.Schemas["BroadcastRoundForm"])
	if fields["syncUrls"] == nil || fields["delay"] == nil || !slices.Equal(required, []string{"name"}) {
		t.Fatalf("invalid composition %v", required)
	}
}

func TestNames(t *testing.T) {
	cases := map[string]string{
		"gameId":      "GameID",
		"apiUrl":      "APIURL",
		"clock.limit": "ClockLimit",
		"_id":         "ID",
		"initialFen":  "InitialFEN",
		"userIds":     "UserIDs",
		"precise_dtz": "PreciseDTZ",
	}
	for in, want := range cases {
		if got := exported(in); got != want {
			t.Errorf("%s became %s, want %s", in, got, want)
		}
	}
}
