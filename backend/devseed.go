package main

import (
	"context"
	"log"
	"os"

	"golang.org/x/crypto/bcrypt"
)

// Development-only test account so local login needs no registration.
// Skipped when APP_ENV=production or LOMBAKUY_DEV_SEED=0. Idempotent: an existing
// account with this email is left unchanged.
const (
	devSeedEmail    = "dummy@lombakuy.test"
	devSeedPassword = "dummy12345678"
)

func (w *Workspace) seedDevAccount() {
	if os.Getenv("APP_ENV") == "production" || os.Getenv("LOMBAKUY_DEV_SEED") == "0" {
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(devSeedPassword), bcrypt.DefaultCost)
	if err != nil {
		log.Printf("Dev seed skipped: %v", err)
		return
	}
	created := false
	err = w.withRepo(context.Background(), true, func(r Repo) error {
		if _, exists, err := r.AccountByEmail(devSeedEmail); err != nil || exists {
			return err
		}
		profile := Profile{
			ID: newID(), Name: "Dummy Tester", Email: devSeedEmail, Avatar: "D",
			University: "Universitas Indonesia", Major: "Teknik Informatika", Role: "Frontend Developer",
			Bio:          "Akun dummy untuk pengujian lokal.",
			Skills:       []string{"React", "UI/UX", "Go"},
			Interests:    []string{"Hackathon", "UI/UX"},
			Discoverable: true, Available: true, SavedCompetitions: []string{},
		}
		created = true
		return r.SaveAccount(Account{profile, string(hash)})
	})
	if err != nil {
		log.Printf("Dev seed failed: %v", err)
	} else if created {
		log.Printf("Dev test account created: %s", devSeedEmail)
	}
}
