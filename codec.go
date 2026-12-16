package lichess

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
)

// Ptr marks an optional field as present, including false, zero and "".
func Ptr[T any](v T) *T { return &v }

func yesNo(accept bool) string {
	if accept {
		return "yes"
	}
	return "no"
}

func setValue[T any](values url.Values, name string, v T) { values.Set(name, fmt.Sprint(v)) }

func setOptional[T any](q url.Values, name string, v *T) {
	if v != nil {
		setValue(q, name, *v)
	}
}

func setCSV[T any](q url.Values, name string, values []T) {
	if values == nil {
		return
	}
	parts := make([]string, len(values))
	for i, v := range values {
		parts[i] = fmt.Sprint(v)
	}
	q.Set(name, strings.Join(parts, ","))
}

func (r *request) form(values url.Values) {
	r.contentType = "application/x-www-form-urlencoded"
	r.body = strings.NewReader(values.Encode())
}

func (r *request) json(value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return fmt.Errorf("lichess %s: encode JSON: %w", r.op, err)
	}
	r.contentType = "application/json"
	r.body = bytes.NewReader(data)
	return nil
}

func doJSON[T any](ctx context.Context, c *Client, r request) (*T, error) {
	ctx, cancel := c.bounded(ctx, r)
	defer cancel()
	resp, err := c.send(ctx, r, false)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	// An idle external engine receives 204 when its long poll expires.
	if resp.StatusCode == http.StatusNoContent {
		return nil, nil
	}
	dec := json.NewDecoder(resp.Body)
	var result T
	if err := dec.Decode(&result); err != nil {
		return nil, fmt.Errorf("lichess %s: decode JSON: %w", r.op, err)
	}
	if err := dec.Decode(new(json.RawMessage)); err != io.EOF {
		if err == nil {
			err = errors.New("multiple JSON values")
		}
		return nil, fmt.Errorf("lichess %s: trailing JSON: %w", r.op, err)
	}
	return &result, nil
}

func doList[T any](ctx context.Context, c *Client, r request) ([]T, error) {
	list, err := doJSON[[]T](ctx, c, r)
	if list == nil {
		return nil, err
	}
	return *list, nil
}

func doHeaders(ctx context.Context, c *Client, r request) (http.Header, error) {
	ctx, cancel := c.bounded(ctx, r)
	defer cancel()
	resp, err := c.send(ctx, r, false)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	_, err = io.Copy(io.Discard, resp.Body)
	return resp.Header, err
}

func doEmpty(ctx context.Context, c *Client, r request) error {
	_, err := doHeaders(ctx, c, r)
	return err
}

func doRaw(ctx context.Context, c *Client, r request) (io.ReadCloser, error) {
	resp, err := c.send(ctx, r, true)
	if err != nil {
		return nil, err
	}
	return resp.Body, nil
}

func doMap[T any](ctx context.Context, c *Client, r request) (map[string]T, error) {
	values, err := doJSON[map[string]T](ctx, c, r)
	if values == nil {
		return nil, err
	}
	return *values, nil
}
