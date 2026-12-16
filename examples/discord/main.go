// Discord prints the reply a /profile command would send to a channel.
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"time"

	lichess "github.com/Sstandby/lichess-go"
)

func profile(ctx context.Context, c *lichess.Client, username string) (string, error) {
	user, err := c.Users.Get(ctx, username, nil)
	if err != nil {
		return "", err
	}
	label := "No rapid games yet"
	if user.Perfs != nil && user.Perfs.Rapid != nil {
		label = fmt.Sprintf("Rapid · %d rating across %d games", user.Perfs.Rapid.Rating, user.Perfs.Rapid.Games)
	}
	return fmt.Sprintf("**%s**\n%s\n<https://lichess.org/@/%s>", user.Username, label, user.ID), nil
}

func main() {
	if len(os.Args) != 2 {
		log.Fatal("Expected a username argument. Try `go run ./examples/discord thibault`.")
	}
	c, err := lichess.NewClient(lichess.WithUserAgent("lichess-go Discord profile example"))
	if err != nil {
		log.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	reply, err := profile(ctx, c, os.Args[1])
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(reply)
}
