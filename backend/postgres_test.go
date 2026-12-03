package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/joho/godotenv"
)

// postgresSchema creates an isolated schema in the local development database and returns a
// connection URL scoped to it plus a direct connection for assertions.
// Opt-in: RUN_POSTGRES_TEST=1 with DATABASE_URL in backend/.env.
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

// postgresWorkspace opens an API store on the schema with the test catalog and its own router,
// as a separate API instance would.
func postgresWorkspace(t *testing.T, dsn string) (*Workspace, *gin.Engine) {
	t.Helper()
	workspace, router := setupWorkspace(t)
	if err := workspace.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(workspace.closeStore)
	return workspace, router
}

func dump(t *testing.T, db *pgx.Conn) workspaceData {
	t.Helper()
	data, err := loadRelational(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func requireViolation(t *testing.T, err error, message string) {
	t.Helper()
	if err == nil || !strings.Contains(err.Error(), message) {
		t.Fatalf("want error containing %q, got %v", message, err)
	}
}

func TestPostgresPersistence(t *testing.T) {
	dsn, db := postgresSchema(t)
	w, _ := postgresWorkspace(t, dsn)
	ctx := context.Background()
	if err := w.withRepo(ctx, true, func(r Repo) error {
		if err := r.SaveAccount(Account{Profile: Profile{ID: "fixture", Name: "Persistent fixture", Email: "fixture@example.test"}}); err != nil {
			return err
		}
		return r.SaveSession("hashed-fixture", session{"fixture", time.Now().Add(time.Hour)}, "")
	}); err != nil {
		t.Fatal(err)
	}
	w.closeStore()
	next, _ := postgresWorkspace(t, dsn)
	var user string
	var found bool
	if err := next.withRepo(ctx, false, func(r Repo) (err error) {
		user, found, err = r.Session("hashed-fixture")
		return err
	}); err != nil || !found || user != "fixture" {
		t.Fatal("session lost after restart", err)
	}
	if dump(t, db).Accounts["fixture"].Profile.Name != "Persistent fixture" {
		t.Fatal("account lost after restart")
	}
	if err := next.withRepo(ctx, true, func(r Repo) error { return r.DeleteSession("hashed-fixture") }); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := db.QueryRow(ctx, "SELECT count(*) FROM sessions").Scan(&count); err != nil || count != 0 {
		t.Fatal("logout not persisted", err)
	}
}

// The full HTTP team workflow persists into normalized rows and is read back per request.
func TestPostgresRelationalTeamWorkflow(t *testing.T) {
	dsn, db := postgresSchema(t)
	_, router := postgresWorkspace(t, dsn)
	owner, _ := registerClient(t, router, "Owner", "Campus A", false)
	recipient, recipientProfile := registerClient(t, router, "Recipient", "campus a", true)
	_, outsider := registerClient(t, router, "Outsider", "Campus B", true)
	requireStatus(t, owner.request("POST", "/api/bookmarks/same", gin.H{"saved": true}), 200)
	team := createTestTeam(t, owner, "same")
	invitation := sendTestInvite(t, owner, team, recipientProfile)
	// A repeated invite returns the existing pending invitation.
	requireStatus(t, owner.request("POST", "/api/teams/"+team.ID+"/invitations", gin.H{"recipientId": recipientProfile.ID}), 200)
	requireStatus(t, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 200)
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

	// The roster API reads straight from the tables.
	response := recipient.request("GET", "/api/workspace", nil)
	requireStatus(t, response, 200)
	var view struct {
		Teams []struct {
			Name    string    `json:"name"`
			Members []Profile `json:"members"`
		} `json:"teams"`
		Invitations []struct {
			Status   string `json:"status"`
			FromUser string `json:"fromUser"`
		} `json:"invitations"`
	}
	_ = json.Unmarshal(response.Body.Bytes(), &view)
	if len(view.Teams) != 1 || view.Teams[0].Name != "Renamed group" || len(view.Teams[0].Members) != 2 || len(view.Invitations) != 1 || view.Invitations[0].FromUser != "Owner" {
		t.Fatalf("workspace view: %s", response.Body.String())
	}
	loaded := dump(t, db)
	ownerAccount := loaded.Accounts[team.OwnerID].Profile
	if !contains(ownerAccount.SavedCompetitions, "same") || len(ownerAccount.Skills) != 2 || ownerAccount.University != "Campus A" {
		t.Fatalf("profile not stored: %+v", ownerAccount)
	}
	if loaded.Accounts[recipientProfile.ID].Profile.University != "campus a" {
		t.Fatal("the user's own university spelling must be kept")
	}
	// Changing university while in a same-university team is refused by Go and the database.
	recipientProfile.University = "Campus B"
	requireStatus(t, recipient.request("PATCH", "/api/profile/me", recipientProfile), 409)

	// Database constraints hold even if Go checks were bypassed.
	_, err := db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, 'same', $2, 9)", team.ID, outsider.ID)
	requireViolation(t, err, "same university")
	_, err = db.Exec(ctx, "UPDATE profiles SET university_id = (SELECT id FROM universities WHERE normalized_name='campus b') WHERE user_id=$1", recipientProfile.ID)
	requireViolation(t, err, "University cannot change")
	_, err = db.Exec(ctx, "INSERT INTO team_invitations (id, team_id, inviter_id, invitee_id, status, created_at) VALUES ('p1', $1, $2, $3, 'pending', now()), ('p2', $1, $2, $3, 'pending', now())", team.ID, team.OwnerID, outsider.ID)
	requireViolation(t, err, "team_invitations_one_pending")
	_, err = db.Exec(ctx, "UPDATE teams SET competition_id='unknown' WHERE id=$1", team.ID)
	if err == nil {
		t.Fatal("team must stay bound to its members' competition")
	}

	// Leaving as the sole remaining member deletes the team and its invitations.
	requireStatus(t, owner.request("POST", "/api/teams/"+team.ID+"/manage", gin.H{"action": "remove", "memberId": recipientProfile.ID}), 200)
	requireStatus(t, owner.request("POST", "/api/teams/"+team.ID+"/manage", gin.H{"action": "leave"}), 200)
	var teams, invitations int
	if err = db.QueryRow(ctx, "SELECT (SELECT count(*) FROM teams), (SELECT count(*) FROM team_invitations)").Scan(&teams, &invitations); err != nil || teams != 0 || invitations != 0 {
		t.Fatalf("team cleanup: %d teams %d invitations %v", teams, invitations, err)
	}
}

func TestPostgresTriggersBlockCapacityAndUnknownPolicy(t *testing.T) {
	dsn, db := postgresSchema(t)
	_, router := postgresWorkspace(t, dsn)
	owner, _ := registerClient(t, router, "CapOwner", "Campus A", false)
	_, second := registerClient(t, router, "Second", "Campus B", true)
	_, third := registerClient(t, router, "Third", "Campus C", true)
	team := createTestTeam(t, owner, "cross") // capacity 2
	ctx := context.Background()
	if _, err := db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, 'cross', $2, 1)", team.ID, second.ID); err != nil {
		t.Fatal(err)
	}
	_, err := db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, 'cross', $2, 2)", team.ID, third.ID)
	requireViolation(t, err, "Team is full")

	tx, err := db.Begin(ctx)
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
	w, _ := postgresWorkspace(t, dsn)
	if len(w.data.Accounts) != 0 {
		t.Fatal("PostgreSQL mode must not keep an in-memory copy")
	}
	loaded := dump(t, db)
	if len(loaded.Accounts) != 2 || len(loaded.Teams["t1"].Members) != 2 || loaded.Invitations["i1"].Status != "accepted" || loaded.OAuthIdentities["google:sub-1"] != "u2" {
		t.Fatalf("legacy data not imported: %+v", loaded)
	}
	if skills := loaded.Accounts["u1"].Profile.Skills; len(skills) != 2 || skills[0] != "Go" || skills[1] != "SQL" {
		t.Fatalf("skills %v", skills)
	}
	if saved := loaded.Accounts["u1"].Profile.SavedCompetitions; len(saved) != 1 || saved[0] != "cross" {
		t.Fatalf("bookmarks %v", saved)
	}
	if loaded.Drafts["d1"].ReviewStatus != "draft" || loaded.Drafts["d1"].Title != "Old draft" {
		t.Fatalf("draft %+v", loaded.Drafts["d1"])
	}
	var flagged bool
	var origin, state string
	var importedAt *time.Time
	if err := db.QueryRow(ctx, "SELECT needs_revalidation FROM teams WHERE id='t1'").Scan(&flagged); err != nil || !flagged {
		t.Fatal("team on unverified rules must be kept and flagged for revalidation", err)
	}
	if err := db.QueryRow(ctx, "SELECT origin, status FROM competitions WHERE id='removed-competition'").Scan(&origin, &state); err != nil || origin != "legacy" || state != "archived" {
		t.Fatal("missing competition placeholder", origin, state, err)
	}
	if err := db.QueryRow(ctx, "SELECT imported_at FROM workspace_state WHERE id=1").Scan(&importedAt); err != nil || importedAt == nil {
		t.Fatal("legacy blob must be stamped as imported", err)
	}
	// Normal writes after import still enforce the rules: nobody new may join the legacy team.
	if _, err := db.Exec(ctx, "INSERT INTO users (id, email) VALUES ('u3', 'u3@example.test')"); err != nil {
		t.Fatal(err)
	}
	_, err := db.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ('t1', 'removed-competition', 'u3', 2)")
	requireViolation(t, err, "University rules are unconfirmed")

	postgresWorkspace(t, dsn) // a second start must not import again
	var users int
	if err = db.QueryRow(ctx, "SELECT count(*) FROM users").Scan(&users); err != nil || users != 3 {
		t.Fatalf("import must run once: %d users %v", users, err)
	}
}

// Drafts, revision history, sources and published snapshots round-trip through the tables unchanged.
func TestPostgresDraftAndPublicationRoundTrip(t *testing.T) {
	dsn, _ := postgresSchema(t)
	w, _ := postgresWorkspace(t, dsn)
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
	ctx := context.Background()
	if err := w.withRepo(ctx, true, func(r Repo) error {
		if err := r.SaveAccount(Account{Profile: Profile{ID: "author", Name: "Author", Email: "author@example.test"}}); err != nil {
			return err
		}
		if err := r.SaveDraft(draft); err != nil {
			return err
		}
		if err := r.Publish(snapshot, draft.Owner); err != nil {
			return err
		}
		account, _, err := r.Account("author", true)
		account.Profile.SavedCompetitions = []string{"d1"}
		if err == nil {
			err = r.SaveAccount(account)
		}
		return err
	}); err != nil {
		t.Fatal(err)
	}
	other, router := postgresWorkspace(t, dsn)
	var gotDraft, gotPublished CompetitionDraft
	var account Account
	if err := other.withRepo(ctx, false, func(r Repo) (err error) {
		if gotDraft, _, err = r.Draft("d1", false); err != nil {
			return err
		}
		if gotPublished, _, err = r.Published("d1"); err != nil {
			return err
		}
		account, _, err = r.Account("author", false)
		return err
	}); err != nil {
		t.Fatal(err)
	}
	if changed(gotDraft, draft) || changed(gotPublished, snapshot) {
		got, _ := json.Marshal(gotDraft)
		t.Fatalf("draft changed on reload: %s", got)
	}
	if !contains(account.Profile.SavedCompetitions, "d1") {
		t.Fatal("bookmark to a published submission lost")
	}
	client := &testClient{router: router}
	response := client.request("GET", "/api/competitions/d1", nil)
	requireStatus(t, response, 200)
	var item Competition
	_ = json.Unmarshal(response.Body.Bytes(), &item)
	if item.UniversityPolicy != "unknown" || item.PosterImage == "" {
		t.Fatalf("published competition not served: %s", response.Body.String())
	}
}

// Two API instances on one database: sessions are shared, and concurrent writes through
// different instances cannot overfill a team, duplicate an invitation or an email.
func TestPostgresTwoInstancesShareDatabase(t *testing.T) {
	dsn, db := postgresSchema(t)
	_, first := postgresWorkspace(t, dsn)
	_, second := postgresWorkspace(t, dsn)
	routers := []*gin.Engine{first, second}
	ctx := context.Background()

	// A session created on one instance is valid on the other.
	owner, _ := registerClient(t, first, "Owner", "Campus A", false)
	elsewhere := &testClient{router: second, cookie: owner.cookie}
	requireStatus(t, elsewhere.request("GET", "/api/auth/me", nil), 200)

	// Concurrent registration of one email through both instances: exactly one succeeds.
	var wait sync.WaitGroup
	codes := make([]int, 8)
	for i := range codes {
		wait.Add(1)
		go func(i int) {
			defer wait.Done()
			client := &testClient{router: routers[i%2]}
			codes[i] = client.request("POST", "/api/auth/register", gin.H{"name": "Racer", "email": "racer@example.test", "password": "test-only-long-password"}).Code
		}(i)
	}
	wait.Wait()
	if created := count(codes, 201); created != 1 || count(codes, 409) != len(codes)-1 {
		t.Fatalf("duplicate registration codes %v", codes)
	}

	// Six candidates, a team with one free seat ("cross" holds 2), everyone invited.
	team := createTestTeam(t, owner, "cross")
	candidates := []*testClient{}
	invitations := []Invitation{}
	for i := 0; i < 6; i++ {
		client, profile := registerClient(t, routers[i%2], fmt.Sprintf("Candidate%d", i), fmt.Sprintf("Campus %d", i), true)
		candidates = append(candidates, client)
		invitations = append(invitations, sendTestInvite(t, owner, team, profile))
	}
	// All accept at once, alternating instances: exactly one joins.
	codes = make([]int, len(candidates))
	for i := range candidates {
		wait.Add(1)
		go func(i int) {
			defer wait.Done()
			client := &testClient{router: routers[(i+1)%2], cookie: candidates[i].cookie}
			codes[i] = client.request("POST", "/api/invitations/"+invitations[i].ID+"/respond", gin.H{"status": "accepted"}).Code
		}(i)
	}
	wait.Wait()
	var members int
	if err := db.QueryRow(ctx, "SELECT count(*) FROM team_members WHERE team_id=$1", team.ID).Scan(&members); err != nil || members != 2 || count(codes, 200) != 1 || count(codes, 409) != len(codes)-1 {
		t.Fatalf("capacity race: %d members, codes %v, %v", members, codes, err)
	}

	// Concurrent duplicate invitations from both instances leave one pending invitation.
	_, late := registerClient(t, second, "Late", "Campus Z", true)
	ownerClient, _ := registerClient(t, second, "Owner3", "Campus Z", false)
	team3 := createTestTeam(t, ownerClient, "same")
	codes = make([]int, 8)
	for i := range codes {
		wait.Add(1)
		go func(i int) {
			defer wait.Done()
			client := &testClient{router: routers[i%2], cookie: ownerClient.cookie}
			codes[i] = client.request("POST", "/api/teams/"+team3.ID+"/invitations", gin.H{"recipientId": late.ID}).Code
		}(i)
	}
	wait.Wait()
	var pending int
	if err := db.QueryRow(ctx, "SELECT count(*) FROM team_invitations WHERE team_id=$1 AND status='pending'", team3.ID).Scan(&pending); err != nil || pending != 1 {
		t.Fatalf("duplicate invitations: %d pending, codes %v, %v", pending, codes, err)
	}
	for _, code := range codes {
		if code != http.StatusCreated && code != http.StatusOK && code != http.StatusConflict {
			t.Fatalf("unexpected invitation status codes %v", codes)
		}
	}
}

func count(values []int, want int) int {
	total := 0
	for _, value := range values {
		if value == want {
			total++
		}
	}
	return total
}
