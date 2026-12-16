package lichess

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"iter"
	"sync"
	"sync/atomic"
)

// Stream reads one NDJSON record at a time. A single goroutine should call
// Next. Close can run concurrently to interrupt a blocked read.
type Stream[T any] struct {
	scanner *bufio.Scanner
	closed  atomic.Bool
	close   func() error
	op      string
	line    int
}

func doStream[T any](ctx context.Context, c *Client, r request) (*Stream[T], error) {
	body, err := doRaw(ctx, c, r)
	if err != nil {
		return nil, err
	}
	scanner := bufio.NewScanner(body)
	scanner.Buffer(nil, 16<<20)
	return &Stream[T]{scanner: scanner, close: sync.OnceValue(body.Close), op: r.op}, nil
}

// Close stops the stream and releases the HTTP connection. It is idempotent.
func (s *Stream[T]) Close() error { s.closed.Store(true); return s.close() }

// Next skips blank keepalives and returns io.EOF on normal completion.
// Any error ends the stream. Records are limited to 16 MiB each.
func (s *Stream[T]) Next() (T, error) {
	var zero T
	if s.closed.Load() {
		return zero, io.EOF
	}
	for s.scanner.Scan() {
		s.line++
		data := bytes.TrimSpace(s.scanner.Bytes())
		if len(data) == 0 {
			continue
		}
		var item T
		if err := json.Unmarshal(data, &item); err != nil {
			s.Close()
			return zero, fmt.Errorf("lichess %s: NDJSON line %d: %w", s.op, s.line, err)
		}
		return item, nil
	}
	err := s.scanner.Err()
	s.Close()
	if err != nil {
		return zero, fmt.Errorf("lichess %s: read stream: %w", s.op, err)
	}
	return zero, io.EOF
}

// All returns a single-use iterator over the remaining records. Iteration
// closes the stream even on early exit. A read error is yielded once.
func (s *Stream[T]) All() iter.Seq2[T, error] {
	return func(yield func(T, error) bool) {
		defer s.Close()
		for {
			v, err := s.Next()
			if err == io.EOF || !yield(v, err) || err != nil {
				return
			}
		}
	}
}
