package main

import (
	"context"
	"github.com/jackc/pgx/v5"
	"github.com/joho/godotenv"
	"net/url"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestPostgresPersistence(t *testing.T) {
	if os.Getenv("RUN_POSTGRES_TEST") != "1" {
		t.Skip("local PostgreSQL integration opt-in")
	}
	env, err := godotenv.Read(".env")
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, env["DATABASE_URL"])
	if err != nil {
		t.Fatal("database connection failed")
	}
	defer db.Close(ctx)
	schema := "test_" + newID()
	if _, err = db.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	defer db.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE")
	u, _ := url.Parse(env["DATABASE_URL"])
	q := u.Query()
	q.Set("search_path", schema+",public")
	u.RawQuery = q.Encode()
	w, err := openWorkspace(filepath.Join(t.TempDir(), "workspace.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = w.connectPostgres(u.String()); err != nil {
		t.Fatal(err)
	}
	if err = w.commit(func() error {
		w.data.Accounts["fixture"] = Account{Profile: Profile{ID: "fixture", Name: "Persistent fixture"}}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if err = w.persistSession("hashed-fixture", session{"fixture", time.Now().Add(time.Hour)}, ""); err != nil {
		t.Fatal(err)
	}
	w.db.Close(ctx)
	next, _ := openWorkspace(filepath.Join(t.TempDir(), "workspace.json"))
	if err = next.connectPostgres(u.String()); err != nil {
		t.Fatal(err)
	}
	defer next.db.Close(ctx)
	if next.data.Accounts["fixture"].Profile.Name != "Persistent fixture" || next.sessions["hashed-fixture"].UserID != "fixture" {
		t.Fatal("data/session lost after restart")
	}
	if err = next.deleteSession("hashed-fixture"); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = next.db.QueryRow(ctx, "SELECT count(*) FROM sessions").Scan(&count); err != nil || count != 0 {
		t.Fatal("logout not persisted", err)
	}
}
