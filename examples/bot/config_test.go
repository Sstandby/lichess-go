package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLoadConfig(t *testing.T) {
	const file = "LICHESS_TOKEN='file-token'\nLICHESS_GAME_ID=abcdefgh\n"
	tests := []struct {
		name    string
		dotenv  string
		env     map[string]string
		want    botConfig
		wantErr string
	}{
		{
			name:   "file only",
			dotenv: file,
			want:   botConfig{token: "file-token", gameID: "abcdefgh"},
		},
		{
			name: "environment without a file",
			env:  map[string]string{"LICHESS_TOKEN": "shell-token"},
			want: botConfig{token: "shell-token"},
		},
		{
			name:   "override just the token",
			dotenv: file,
			env:    map[string]string{"LICHESS_TOKEN": "shell-token"},
			want:   botConfig{token: "shell-token", gameID: "abcdefgh"},
		},
		{
			name:   "clear the game ID for the account stream",
			dotenv: file,
			env:    map[string]string{"LICHESS_GAME_ID": ""},
			want:   botConfig{token: "file-token"},
		},
		{
			name:    "empty environment token prevents fallback",
			dotenv:  file,
			env:     map[string]string{"LICHESS_TOKEN": ""},
			wantErr: "LICHESS_TOKEN",
		},
		{
			name:    "missing token",
			wantErr: "LICHESS_TOKEN",
		},
		{
			name:    "blank token",
			dotenv:  "LICHESS_TOKEN='   '\n",
			wantErr: "LICHESS_TOKEN",
		},
		{
			name:    "invalid syntax",
			dotenv:  "LICHESS_TOKEN=\"do-not-log\n",
			wantErr: "invalid syntax",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), ".env")
			if tt.dotenv != "" {
				if err := os.WriteFile(path, []byte(tt.dotenv), 0600); err != nil {
					t.Fatal(err)
				}
			}
			cfg, err := loadConfig(path, func(key string) (string, bool) {
				v, ok := tt.env[key]
				return v, ok
			})
			if tt.wantErr != "" {
				if err == nil || !strings.Contains(err.Error(), tt.wantErr) {
					t.Fatalf("expected an error containing %q", tt.wantErr)
				}
				if strings.Contains(err.Error(), "do-not-log") {
					t.Fatal("error disclosed the token")
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if cfg != tt.want {
				t.Error("unexpected bot configuration")
			}
		})
	}
}
