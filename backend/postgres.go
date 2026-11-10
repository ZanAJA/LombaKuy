package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"github.com/jackc/pgx/v5"
	"time"
)

//go:embed migrations/001_workspace.sql
var workspaceMigration string

//go:embed migrations/002_publication.sql
var publicationMigration string

// A dedicated connection owns the advisory lock for this single API process.
// Refuse a second writer rather than allow stale in-memory state to overwrite data.
func (w *Workspace) connectPostgres(url string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	db, err := pgx.Connect(ctx, url)
	if err != nil {
		return errors.New("PostgreSQL connection failed")
	}
	success := false
	defer func() {
		if !success {
			db.Close(context.Background())
		}
	}()
	var locked bool
	if err = db.QueryRow(ctx, "SELECT pg_try_advisory_lock(hashtextextended(current_schema(),72841832))").Scan(&locked); err != nil || !locked {
		return errors.New("PostgreSQL workspace already has an active API writer")
	}
	if _, err = db.Exec(ctx, workspaceMigration+"\n"+publicationMigration); err != nil {
		return err
	}
	initial, err := json.Marshal(w.data)
	if err != nil {
		return err
	}
	if _, err = db.Exec(ctx, "INSERT INTO workspace_state(id,data) VALUES(1,$1) ON CONFLICT DO NOTHING", initial); err != nil {
		return err
	}
	var stored []byte
	if err = db.QueryRow(ctx, "SELECT data FROM workspace_state WHERE id=1").Scan(&stored); err != nil {
		return err
	}
	if err = json.Unmarshal(stored, &w.data); err != nil {
		return err
	}
	if w.data.Accounts == nil || w.data.Teams == nil || w.data.Invitations == nil || w.data.Drafts == nil {
		return errors.New("Invalid PostgreSQL workspace")
	}
	rows, err := db.Query(ctx, "SELECT token_hash,user_id,expires_at FROM sessions WHERE expires_at > now()")
	if err != nil {
		return err
	}
	for rows.Next() {
		var key string
		var s session
		if err = rows.Scan(&key, &s.UserID, &s.Expires); err != nil {
			rows.Close()
			return err
		}
		if _, ok := w.data.Accounts[s.UserID]; ok {
			w.sessions[key] = s
		}
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	if w.data.Published == nil {
		w.data.Published = map[string]CompetitionDraft{}
	}
	w.db = db
	success = true
	return nil
}
func (w *Workspace) savePostgres(data []byte) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, err := w.db.Exec(ctx, "UPDATE workspace_state SET data=$1,updated_at=now() WHERE id=1", data)
	return err
}
func (w *Workspace) persistSession(key string, s session, old string) error {
	if w.db == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	tx, err := w.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, "DELETE FROM sessions WHERE token_hash=$1 OR expires_at <= now()", old); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)", key, s.UserID, s.Expires); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
func (w *Workspace) deleteSession(key string) error {
	if w.db == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, err := w.db.Exec(ctx, "DELETE FROM sessions WHERE token_hash=$1", key)
	return err
}
