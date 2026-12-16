package main

import (
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type botConfig struct {
	token  string
	gameID string
}

func loadConfig(path string, lookupEnv func(string) (string, bool)) (botConfig, error) {
	data, err := os.ReadFile(path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return botConfig{}, err
	}
	values, err := godotenv.UnmarshalBytes(data)
	if err != nil {
		// Parser errors can include the line containing the token.
		return botConfig{}, fmt.Errorf("invalid syntax in %s: expected KEY=value", path)
	}

	get := func(key string) string {
		if v, ok := lookupEnv(key); ok {
			return strings.TrimSpace(v)
		}
		return strings.TrimSpace(values[key])
	}
	cfg := botConfig{token: get("LICHESS_TOKEN"), gameID: get("LICHESS_GAME_ID")}
	if cfg.token == "" {
		return botConfig{}, fmt.Errorf("set LICHESS_TOKEN in the environment or %s", path)
	}
	return cfg, nil
}
