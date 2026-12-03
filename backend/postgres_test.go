package main

import (
	"context"
	"encoding/json"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/joho/godotenv"
)

// postgresSchema creates an isolated schema in the local development database and returns a
// connection URL scoped to it. Opt-in: RUN_POSTGRES_TEST=1 with DATABASE_URL in backend/.env.
func postgresSchema(t *testing.T) (string, *pgx.Conn) {
	t.Helper()
	if os.Getenv("RUN_POSTGRES_TEST") != "1" {
		t.Skip("local PostgreSQL integration opt-in")
	}
	env, err := godotenv.Read(".env")
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	admin, err := pgx.Connect(ctx, env["DATABASE_URL"])
	if err != nil {
		t.Fatal("database connection failed")
	}
	schema := "test_" + newID()
	if _, err = admin.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		admin.Exec(context.Background(), "DROP SCHEMA "+schema+" CASCADE")
		admin.Close(context.Background())
	})
	u, _ := url.Parse(env["DATABASE_URL"])
	q := u.Query()
	q.Set("search_path", schema+",public")
	u.RawQuery = q.Encode()
	scoped, err := pgx.Connect(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { scoped.Close(context.Background()) })
	return u.String(), scoped
}

func reopenPostgres(t *testing.T, w *Workspace, dsn string) *Workspace {
	t.Helper()
	w.db.Close(context.Background())
	next, err := openWorkspace(filepath.Join(t.TempDir(), "workspace.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = next.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { next.db.Close(context.Background()) })
	return next
}

func requireViolation(t *testing.T, err error, message string) {
	t.Helper()
	if err == nil || !strings.Contains(err.Error(), message) {
		t.Fatalf("want error containing %q, got %v", message, err)
	}
}

func TestPostgresPersistence(t *testing.T) {
	dsn, _ := postgresSchema(t)
	w, err := openWorkspace(filepath.Join(t.TempDir(), "workspace.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = w.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	if err = w.commit(func() error {
		w.data.Accounts["fixture"] = Account{Profile: Profile{ID: "fixture", Name: "Persistent fixture", Email: "fixture@example.test", Skills: []string{}, Interests: []string{}, SavedCompetitions: []string{}}}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if err = w.persistSession("hashed-fixture", session{"fixture", time.Now().Add(time.Hour)}, ""); err != nil {
		t.Fatal(err)
	}
	next := reopenPostgres(t, w, dsn)
	if next.data.Accounts["fixture"].Profile.Name != "Persistent fixture" || next.sessions["hashed-fixture"].UserID != "fixture" {
		t.Fatal("data/session lost after restart")
	}
	if err = next.deleteSession("hashed-fixture"); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = next.db.QueryRow(context.Background(), "SELECT count(*) FROM sessions").Scan(&count); err != nil || count != 0 {
		t.Fatal("logout not persisted", err)
	}
}

// The full HTTP team workflow persists into normalized rows and survives a restart.
func TestPostgresRelationalTeamWorkflow(t *testing.T) {
	dsn, db := postgresSchema(t)
	workspace, router := setupWorkspace(t)
	if err := workspace.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	owner, _ := registerClient(t, router, "Owner", "Campus A", false)
	recipient, recipientProfile := registerClient(t, router, "Recipient", "campus a", true)
	_, outsider := registerClient(t, router, "Outsider", "Campus B", true)
	requireStatus(t, owner.request("POST", "/api/bookmarks/same", gin.H{"saved": true}), 200)
	team := createTestTeam(t, owner, "same")
	invitation := sendTestInvite(t, owner, team, recipientProfile)
	requireStatus(t, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 200)
	requireStatus(t, owner.request("POST", "/api/teams/"+team.ID+"/manage", gin.H{"action": "rename", "name": "Renamed group"}), 200)

	ctx := context.Background()
	var universities, members int
	var status, inviter string
	var responded *time.Time
	if err := db.QueryRow(ctx, "SELECT count(*) FROM universities").Scan(&universities); err != nil || universities != 2 {
		t.Fatalf("case variants of one campus must share a university row: %d %v", universities, err)
	}
	if err := db.QueryRow(ctx, "SELECT count(*) FROM team_members WHERE team_id=$1", team.ID).Scan(&members); err != nil || members != 2 {
		t.Fatalf("members %d %v", members, err)
	}
	if err := db.QueryRow(ctx, "SELECT status, inviter_id, responded_at FROM team_invitations WHERE id=$1", invitation.ID).Scan(&status, &inviter, &responded); err != nil || status != "accepted" || responded == nil || inviter != team.OwnerID {
		t.Fatalf("invitation row %s %s %v %v", status, inviter, responded, err)
	}

	next := reopenPostgres(t, workspace, dsn)
	reloaded := next.data.Teams[team.ID]
	if reloaded.Name != "Renamed group" || len(reloaded.Members) != 2 || reloaded.Members[0] != team.OwnerID || reloaded.OwnerID != team.OwnerID {
		t.Fatalf("team not restored: %+v", reloaded)
	}
	if next.data.Invitations[invitation.ID].Status != "accepted" {
		t.Fatal("invitation status not restored")
	}
	ownerAccount := next.data.Accounts[team.OwnerID].Profile
	if !contains(ownerAccount.SavedCompetitions, "same") || len(ownerAccount.Skills) != 2 || ownerAccount.University != "Campus A" {
		t.Fatalf("profile not restored: %+v", ownerAccount)
	}
	if next.data.Accounts[recipientProfile.ID].Profile.University != "campus a" {
		t.Fatal("the user's own university spelling must be kept")
	}

	// Database constraints hold even if Go checks were bypassed.
	_, err := next.db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, 'same', $2, 9)", team.ID, outsider.ID)
	requireViolation(t, err, "same university")
	_, err = next.db.Exec(ctx, "UPDATE profiles SET university_id = (SELECT id FROM universities WHERE normalized_name='campus b') WHERE user_id=$1", recipientProfile.ID)
	requireViolation(t, err, "University cannot change")
	_, err = next.db.Exec(ctx, "INSERT INTO team_invitations (id, team_id, inviter_id, invitee_id, status, created_at) VALUES ('p1', $1, $2, $3, 'pending', now()), ('p2', $1, $2, $3, 'pending', now())", team.ID, team.OwnerID, outsider.ID)
	requireViolation(t, err, "team_invitations_one_pending")
	_, err = next.db.Exec(ctx, "UPDATE teams SET competition_id='unknown' WHERE id=$1", team.ID)
	if err == nil {
		t.Fatal("team must stay bound to its members' competition")
	}
}

func TestPostgresTriggersBlockCapacityAndUnknownPolicy(t *testing.T) {
	dsn, _ := postgresSchema(t)
	workspace, router := setupWorkspace(t)
	if err := workspace.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	owner, _ := registerClient(t, router, "CapOwner", "Campus A", false)
	_, second := registerClient(t, router, "Second", "Campus B", true)
	_, third := registerClient(t, router, "Third", "Campus C", true)
	team := createTestTeam(t, owner, "cross") // capacity 2
	ctx := context.Background()
	if _, err := workspace.db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, 'cross', $2, 1)", team.ID, second.ID); err != nil {
		t.Fatal(err)
	}
	_, err := workspace.db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, 'cross', $2, 2)", team.ID, third.ID)
	requireViolation(t, err, "Team is full")

	tx, err := workspace.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, "INSERT INTO teams (id, competition_id, owner_id, name) VALUES ('t-unknown', 'unknown', $1, 'Unknown rules')", third.ID); err != nil {
		t.Fatal(err)
	}
	_, err = tx.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ('t-unknown', 'unknown', $1, 0)", third.ID)
	requireViolation(t, err, "University rules are unconfirmed")
}

func TestPostgresLegacyBlobImport(t *testing.T) {
	dsn, db := postgresSchema(t)
	ctx := context.Background()
	legacy := workspaceData{
		Accounts: map[string]Account{
			"u1": {Profile: Profile{ID: "u1", Name: "Legacy Owner", Email: "owner@example.test", University: "Campus A", Skills: []string{"Go", "go", "SQL"}, SavedCompetitions: []string{"cross", "never-listed"}}, PasswordHash: "$2a$10$fixturefixturefixturefixturefixturefixturefixturefixtu"},
			"u2": {Profile: Profile{ID: "u2", Name: "Legacy Member", Email: "member@example.test", University: "Campus B", Discoverable: true, Available: true, Skills: []string{"Design"}}},
		},
		Teams:           map[string]Team{"t1": {ID: "t1", Name: "Legacy team", CompetitionID: "removed-competition", OwnerID: "u1", Members: []string{"u1", "u2"}}},
		Invitations:     map[string]Invitation{"i1": {ID: "i1", TeamID: "t1", RecipientID: "u2", Status: "accepted", CreatedAt: time.Date(2026, 10, 1, 0, 0, 0, 0, time.UTC)}},
		Drafts:          map[string]CompetitionDraft{"d1": {ID: "d1", Owner: "u1", DraftRevision: DraftRevision{Version: 1, SavedAt: time.Date(2026, 10, 2, 0, 0, 0, 0, time.UTC), DraftFields: DraftFields{Title: "Old draft", UniversityPolicy: "unknown"}}, History: []DraftRevision{}}},
		Published:       map[string]CompetitionDraft{},
		OAuthIdentities: map[string]string{"google:sub-1": "u2"},
	}
	blob, _ := json.Marshal(legacy)
	migration, _ := migrationFiles.ReadFile("migrations/001_workspace.sql")
	if _, err := db.Exec(ctx, string(migration)); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, "INSERT INTO workspace_state(id, data) VALUES (1, $1)", blob); err != nil {
		t.Fatal(err)
	}
	setupWorkspace(t) // installs the test catalog (cross/same/unknown)
	w, err := openWorkspace(filepath.Join(t.TempDir(), "workspace.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = w.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	if len(w.data.Accounts) != 2 || len(w.data.Teams["t1"].Members) != 2 || w.data.Invitations["i1"].Status != "accepted" || w.data.OAuthIdentities["google:sub-1"] != "u2" {
		t.Fatalf("legacy data not imported: %+v", w.data)
	}
	if skills := w.data.Accounts["u1"].Profile.Skills; len(skills) != 2 || skills[0] != "Go" || skills[1] != "SQL" {
		t.Fatalf("skills %v", skills)
	}
	if saved := w.data.Accounts["u1"].Profile.SavedCompetitions; len(saved) != 1 || saved[0] != "cross" {
		t.Fatalf("bookmarks %v", saved)
	}
	if w.data.Drafts["d1"].ReviewStatus != "draft" || w.data.Drafts["d1"].Title != "Old draft" {
		t.Fatalf("draft %+v", w.data.Drafts["d1"])
	}
	var flagged bool
	var origin, state string
	var importedAt *time.Time
	if err = db.QueryRow(ctx, "SELECT needs_revalidation FROM teams WHERE id='t1'").Scan(&flagged); err != nil || !flagged {
		t.Fatal("team on unverified rules must be kept and flagged for revalidation", err)
	}
	if err = db.QueryRow(ctx, "SELECT origin, status FROM competitions WHERE id='removed-competition'").Scan(&origin, &state); err != nil || origin != "legacy" || state != "archived" {
		t.Fatal("missing competition placeholder", origin, state, err)
	}
	if err = db.QueryRow(ctx, "SELECT imported_at FROM workspace_state WHERE id=1").Scan(&importedAt); err != nil || importedAt == nil {
		t.Fatal("legacy blob must be stamped as imported", err)
	}
	// Normal writes after import still enforce the rules: nobody new may join the legacy team.
	_, err = w.db.Exec(ctx, "INSERT INTO users (id, email) VALUES ('u3', 'u3@example.test')")
	if err != nil {
		t.Fatal(err)
	}
	_, err = w.db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ('t1', 'removed-competition', 'u3', 2)")
	requireViolation(t, err, "University rules are unconfirmed")

	next := reopenPostgres(t, w, dsn)
	var users int
	if err = next.db.QueryRow(ctx, "SELECT count(*) FROM users").Scan(&users); err != nil || users != 3 {
		t.Fatalf("import must run once: %d users %v", users, err)
	}
}

// Drafts, revision history, sources and published snapshots round-trip through the tables unchanged.
func TestPostgresDraftAndPublicationRoundTrip(t *testing.T) {
	dsn, _ := postgresSchema(t)
	setupWorkspace(t)
	w, err := openWorkspace(filepath.Join(t.TempDir(), "workspace.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = w.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	two, four := 2, 4
	key := strings.Repeat("ab", 24)
	saved := time.Date(2026, 11, 1, 8, 30, 0, 0, time.UTC)
	draft := CompetitionDraft{
		ID: "d1", Owner: "author", ReviewStatus: "published", SubmittedVersion: 2, ReviewNote: "ok",
		Sources:   []DraftSource{{Key: key, Media: "image/png"}},
		PosterKey: key, PosterMedia: "image/png",
		DraftRevision: DraftRevision{Version: 2, SavedAt: saved, DraftFields: DraftFields{Title: "Hackathon", Organizer: "Org", Deadline: "2026-12-20", RegistrationStart: "2026-11-01", TeamMin: &two, TeamMax: &four, UniversityPolicy: "cross_university", Category: "Technology", SourceURL: "https://example.test/post", Caption: "Daftar sekarang", Evidence: []SourceEvidence{{Field: "title", Source: "caption", Quote: "Daftar"}}}},
		History:       []DraftRevision{{Version: 1, SavedAt: saved.Add(-time.Hour), DraftFields: DraftFields{Title: "Hackathon v1", Evidence: []SourceEvidence{}}}},
	}
	snapshot := draft
	snapshot.History, snapshot.Owner = nil, ""
	if err = w.commit(func() error {
		w.data.Accounts["author"] = Account{Profile: Profile{ID: "author", Name: "Author", Email: "author@example.test", Skills: []string{}, Interests: []string{}, SavedCompetitions: []string{"d1"}}}
		w.data.Drafts["d1"] = draft
		w.data.Published["d1"] = snapshot
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	next := reopenPostgres(t, w, dsn)
	if changed(next.data.Drafts["d1"], draft) || changed(next.data.Published["d1"], snapshot) {
		got, _ := json.Marshal(next.data.Drafts["d1"])
		t.Fatalf("draft changed on reload: %s", got)
	}
	if !contains(next.data.Accounts["author"].Profile.SavedCompetitions, "d1") {
		t.Fatal("bookmark to a published submission lost")
	}
	if item, ok := next.lookupCompetition("d1"); !ok || item.UniversityPolicy != "unknown" || item.PosterImage == "" {
		t.Fatalf("published competition not served: %+v", item)
	}
}
