package main

import (
	"context"
	"errors"
	"math/rand/v2"
	"os"
	"path/filepath"
	"time"

	"github.com/jackc/pgx/v5"
)

// Shared state: with PostgreSQL configured, uploaded files, rate limits and OAuth attempts
// live in the database so any API instance can serve the next request. Without it (local
// development) they stay on disk and in process memory as before.

var errFileNotFound = errors.New("stored file not found")

func (w *Workspace) withConn(ctx context.Context, fn func(*pgx.Conn) error) error {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	conn, err := w.pool.acquire(ctx)
	if err != nil {
		return err
	}
	defer w.pool.release(conn)
	return fn(conn)
}

// putFile stores an uploaded source under key.
func (w *Workspace) putFile(ctx context.Context, key, media string, data []byte) error {
	if w.pool != nil {
		return w.withConn(ctx, func(conn *pgx.Conn) error {
			_, err := conn.Exec(ctx, "INSERT INTO stored_files (key, media, data) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING", key, media, data)
			return err
		})
	}
	path := w.posterPath(key)
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	return os.WriteFile(path, data, 0600)
}

// getFile reads a stored source. In PostgreSQL mode a file missing from the table is still
// looked up on disk, so posters uploaded before the move keep working in development.
func (w *Workspace) getFile(ctx context.Context, key string) ([]byte, error) {
	if w.pool != nil {
		var data []byte
		err := w.withConn(ctx, func(conn *pgx.Conn) error {
			return conn.QueryRow(ctx, "SELECT data FROM stored_files WHERE key = $1", key).Scan(&data)
		})
		if err == nil {
			return data, nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return nil, err
		}
	}
	data, err := os.ReadFile(w.posterPath(key))
	if errors.Is(err, os.ErrNotExist) {
		return nil, errFileNotFound
	}
	return data, err
}

// deleteFile removes a source that was stored but never linked to a draft.
func (w *Workspace) deleteFile(ctx context.Context, key string) {
	if w.pool != nil {
		_ = w.withConn(ctx, func(conn *pgx.Conn) error {
			_, err := conn.Exec(ctx, "DELETE FROM stored_files WHERE key = $1", key)
			return err
		})
		return
	}
	_ = os.Remove(w.posterPath(key))
}

// hit counts one attempt for key in a fixed window and reports the count so far. When the
// database cannot be reached the request is allowed (count 0) rather than locking users out.
func (w *Workspace) hit(ctx context.Context, key string, window time.Duration) int {
	if w.pool == nil {
		w.mutex.Lock()
		defer w.mutex.Unlock()
		now := time.Now()
		for name, value := range w.attempts {
			if now.After(value.Until) {
				delete(w.attempts, name)
			}
		}
		value := w.attempts[key]
		if value.Until.IsZero() {
			value.Until = now.Add(window)
		}
		value.Count++
		w.attempts[key] = value
		return value.Count
	}
	count := 0
	_ = w.withConn(ctx, func(conn *pgx.Conn) error {
		if rand.IntN(100) == 0 {
			_, _ = conn.Exec(ctx, "DELETE FROM rate_limits WHERE until < now() - interval '1 hour'")
		}
		return conn.QueryRow(ctx, `INSERT INTO rate_limits (key, count, until) VALUES ($1, 1, now() + make_interval(secs => $2))
ON CONFLICT (key) DO UPDATE SET
  count = CASE WHEN rate_limits.until < now() THEN 1 ELSE rate_limits.count + 1 END,
  until = CASE WHEN rate_limits.until < now() THEN now() + make_interval(secs => $2) ELSE rate_limits.until END
RETURNING count`, key, window.Seconds()).Scan(&count)
	})
	return count
}

// saveOAuthAttempt remembers the provider and PKCE verifier for a state value.
func (w *Workspace) saveOAuthAttempt(ctx context.Context, state string, attempt oauthAttempt) error {
	if w.pool != nil {
		return w.withConn(ctx, func(conn *pgx.Conn) error {
			if _, err := conn.Exec(ctx, "DELETE FROM oauth_attempts WHERE expires_at < now()"); err != nil {
				return err
			}
			_, err := conn.Exec(ctx, "INSERT INTO oauth_attempts (state_hash, provider, verifier, expires_at) VALUES ($1, $2, $3, $4)", sessionKey(state), attempt.Provider, attempt.Verifier, attempt.Expires)
			return err
		})
	}
	w.mutex.Lock()
	defer w.mutex.Unlock()
	for key, value := range w.oauthAttempts {
		if time.Now().After(value.Expires) {
			delete(w.oauthAttempts, key)
		}
	}
	if len(w.oauthAttempts) >= 1000 {
		return errors.New("too many pending sign-ins")
	}
	w.oauthAttempts[sessionKey(state)] = attempt
	return nil
}

// takeOAuthAttempt returns and forgets the attempt for state; each state works once.
func (w *Workspace) takeOAuthAttempt(ctx context.Context, state string) (oauthAttempt, bool) {
	if w.pool != nil {
		var attempt oauthAttempt
		err := w.withConn(ctx, func(conn *pgx.Conn) error {
			return conn.QueryRow(ctx, "DELETE FROM oauth_attempts WHERE state_hash = $1 RETURNING provider, verifier, expires_at", sessionKey(state)).Scan(&attempt.Provider, &attempt.Verifier, &attempt.Expires)
		})
		return attempt, err == nil
	}
	w.mutex.Lock()
	defer w.mutex.Unlock()
	attempt, ok := w.oauthAttempts[sessionKey(state)]
	delete(w.oauthAttempts, sessionKey(state))
	return attempt, ok
}
