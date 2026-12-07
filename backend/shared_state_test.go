package main

import (
	"bytes"
	"context"
	"testing"
	"time"
)

// Two API instances on one database share uploaded files, rate limits and OAuth attempts,
// as serverless instances must.
func TestPostgresSharedStateAcrossInstances(t *testing.T) {
	dsn, _ := postgresSchema(t)
	first, _ := postgresWorkspace(t, dsn)
	second, _ := postgresWorkspace(t, dsn)
	ctx := context.Background()

	key := newID()
	if err := first.putFile(ctx, key, "image/png", []byte("poster-bytes")); err != nil {
		t.Fatal(err)
	}
	data, err := second.getFile(ctx, key)
	if err != nil || !bytes.Equal(data, []byte("poster-bytes")) {
		t.Fatalf("file not shared: %q %v", data, err)
	}
	second.deleteFile(ctx, key)
	if _, err := first.getFile(ctx, key); err != errFileNotFound {
		t.Fatalf("deleted file still readable: %v", err)
	}

	for i := 1; i <= 3; i++ {
		instance := first
		if i%2 == 0 {
			instance = second
		}
		if got := instance.hit(ctx, "login:203.0.113.9", time.Minute); got != i {
			t.Fatalf("attempt %d counted as %d", i, got)
		}
	}

	state := newID()
	if err := first.saveOAuthAttempt(ctx, state, oauthAttempt{"google", "verifier", time.Now().Add(time.Minute)}); err != nil {
		t.Fatal(err)
	}
	attempt, ok := second.takeOAuthAttempt(ctx, state)
	if !ok || attempt.Provider != "google" || attempt.Verifier != "verifier" {
		t.Fatalf("attempt not shared: %+v %v", attempt, ok)
	}
	if _, ok := first.takeOAuthAttempt(ctx, state); ok {
		t.Fatal("an OAuth state must work only once")
	}
}
