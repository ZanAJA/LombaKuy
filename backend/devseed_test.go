package main

import (
	"golang.org/x/crypto/bcrypt"
	"path/filepath"
	"testing"
)

func TestSeedDevAccount(t *testing.T) {
	w, err := openWorkspace(filepath.Join(t.TempDir(), "w.json"))
	if err != nil {
		t.Fatal(err)
	}
	w.seedDevAccount()
	w.seedDevAccount()
	a, ok, _ := memRepo{w}.AccountByEmail(devSeedEmail)
	if !ok || bcrypt.CompareHashAndPassword([]byte(a.PasswordHash), []byte(devSeedPassword)) != nil {
		t.Fatal("seed missing")
	}
	if len(w.data.Accounts) != 1 {
		t.Fatal("not idempotent")
	}
}
