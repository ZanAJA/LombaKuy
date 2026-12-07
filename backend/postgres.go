package main

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

//go:embed migrations/*.sql
var migrationFiles embed.FS

// Storage model: PostgreSQL tables (migrations/003_relational.sql) are the source of truth.
// Storage model: PostgreSQL tables (migrations/003_relational.sql) are the source of truth and
// every request reads and writes them in its own transaction (see Repo/pgRepo); the API keeps
// no in-memory copy, so several API instances may share one database. A blocking advisory lock
// is held only while migrations, the fixture sync and the one-time legacy import run at startup.
func (w *Workspace) connectPostgres(url string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	db, err := pgx.Connect(ctx, url)
	if err != nil {
		return errors.New("PostgreSQL connection failed")
	}
	defer db.Close(context.Background())
	// Session-level lock: released when this setup connection closes, so instances starting
	// together run migrations one after another instead of racing.
	if _, err = db.Exec(ctx, "SELECT pg_advisory_lock(hashtextextended(current_schema(),72841832))"); err != nil {
		return err
	}
	if err = runMigrations(ctx, db); err != nil {
		return err
	}
	if err = syncFixtureCompetitions(ctx, db); err != nil {
		return fmt.Errorf("fixture catalog sync: %w", err)
	}
	if err = importLegacyWorkspace(ctx, db, w.data); err != nil {
		return fmt.Errorf("legacy workspace import: %w", err)
	}
	w.pool = newConnPool(url, 10)
	// The file-store copy only seeded an empty database; drop it so nothing reads stale data.
	w.data = workspaceData{}
	normalizeWorkspace(&w.data)
	return nil
}

// closeStore releases database connections (tests and shutdown).
func (w *Workspace) closeStore() {
	if w.pool != nil {
		w.pool.close()
	}
}

// runMigrations applies embedded migrations in file-name order, each once, each in a transaction.
// 001 and 002 predate the tracking table and are idempotent, so re-running them is safe.
func runMigrations(ctx context.Context, db *pgx.Conn) error {
	if _, err := db.Exec(ctx, "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"); err != nil {
		return err
	}
	entries, err := fs.ReadDir(migrationFiles, "migrations")
	if err != nil {
		return err
	}
	for _, entry := range entries {
		if !strings.HasSuffix(entry.Name(), ".sql") {
			continue
		}
		var applied bool
		if err = db.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM schema_migrations WHERE version=$1)", entry.Name()).Scan(&applied); err != nil {
			return err
		}
		if applied {
			continue
		}
		body, err := migrationFiles.ReadFile("migrations/" + entry.Name())
		if err != nil {
			return err
		}
		tx, err := db.Begin(ctx)
		if err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, string(body)); err == nil {
			_, err = tx.Exec(ctx, "INSERT INTO schema_migrations(version) VALUES($1)", entry.Name())
		}
		if err != nil {
			tx.Rollback(ctx)
			return fmt.Errorf("migration %s: %w", entry.Name(), err)
		}
		if err = tx.Commit(ctx); err != nil {
			return err
		}
		log.Printf("Applied migration %s", entry.Name())
	}
	return nil
}

// The spec names the permissive rule cross_university_allowed; the API keeps its existing value.
func dbPolicy(policy string) string {
	switch policy {
	case "same_university", "conflicting":
		return policy
	case "cross_university":
		return "cross_university_allowed"
	}
	return "unknown"
}

func optionalDate(value string) *string {
	if _, err := time.Parse("2006-01-02", value); err != nil {
		return nil
	}
	return &value
}
func optionalSize(value int) *int {
	if value < 1 {
		return nil
	}
	return &value
}
func optionalText(value string) *string {
	if value == "" {
		return nil
	}
	return &value
}

// syncFixtureCompetitions mirrors catalog.json so teams and bookmarks can reference fixtures.
// Fixture rows are never deleted: removing one from the catalog must not orphan teams.
func syncFixtureCompetitions(ctx context.Context, db *pgx.Conn) error {
	tx, err := db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	for _, c := range competitions {
		category := c.Category
		if category == "" {
			category = "Other"
		}
		min, max := optionalSize(c.TeamMin), optionalSize(c.TeamMax)
		if min != nil && max != nil && *max < *min {
			max = nil
		}
		_, err = tx.Exec(ctx, `INSERT INTO competitions (id, slug, origin, status, title, organizer, category, description, registration_url, registration_start, registration_deadline, university_policy, team_min, team_max)
VALUES ($1, $1, 'fixture', 'published', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, organizer=EXCLUDED.organizer, category=EXCLUDED.category, description=EXCLUDED.description,
  registration_url=EXCLUDED.registration_url, registration_start=EXCLUDED.registration_start, registration_deadline=EXCLUDED.registration_deadline,
  university_policy=EXCLUDED.university_policy, team_min=EXCLUDED.team_min, team_max=EXCLUDED.team_max, updated_at=now()
WHERE competitions.origin = 'fixture'`,
			c.ID, c.Title, c.Organizer, category, c.Description, optionalText(c.OfficialLink), optionalDate(c.RegistrationStart), optionalDate(c.RegistrationDeadline), dbPolicy(c.UniversityPolicy), min, max)
		if err != nil {
			return fmt.Errorf("%s: %w", c.ID, err)
		}
	}
	return tx.Commit(ctx)
}

// importLegacyWorkspace copies the pre-relational JSON blob (or, on an empty database, the local
// file store) into the tables exactly once. The blob row is kept and stamped, never deleted.
func importLegacyWorkspace(ctx context.Context, db *pgx.Conn, local workspaceData) error {
	var users int
	if err := db.QueryRow(ctx, "SELECT count(*) FROM users").Scan(&users); err != nil {
		return err
	}
	var blob []byte
	var importedAt *time.Time
	err := db.QueryRow(ctx, "SELECT data, imported_at FROM workspace_state WHERE id=1").Scan(&blob, &importedAt)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	hasBlob := err == nil
	if hasBlob && importedAt != nil {
		return nil
	}
	if users > 0 {
		if hasBlob {
			log.Printf("Legacy workspace_state was not imported because relational users already exist; leaving it untouched")
		}
		return nil
	}
	source := local
	if hasBlob {
		source = workspaceData{}
		if err = json.Unmarshal(blob, &source); err != nil {
			return err
		}
	}
	normalizeWorkspace(&source)
	tx, err := db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, "SET LOCAL lombakuy.legacy_import = 'on'"); err != nil {
		return err
	}
	// Teams may point at catalog entries that have since been removed. Keep the team on an
	// archived placeholder with unknown rules (so nobody new can join) rather than drop it.
	for _, team := range source.Teams {
		if _, err = tx.Exec(ctx, `INSERT INTO competitions (id, slug, origin, status, title, university_policy)
VALUES ($1, $1, 'legacy', 'archived', $1, 'unknown') ON CONFLICT (id) DO NOTHING`, team.CompetitionID); err != nil {
			return err
		}
	}
	empty := workspaceData{}
	normalizeWorkspace(&empty)
	if err = syncWorkspace(ctx, tx, empty, source); err != nil {
		return err
	}
	if hasBlob {
		if _, err = tx.Exec(ctx, "UPDATE workspace_state SET imported_at=now() WHERE id=1"); err != nil {
			return err
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return err
	}
	if len(source.Accounts) > 0 {
		log.Printf("Imported legacy workspace: %d accounts, %d teams, %d invitations, %d drafts, %d published", len(source.Accounts), len(source.Teams), len(source.Invitations), len(source.Drafts), len(source.Published))
	}
	return nil
}

func normalizeWorkspace(data *workspaceData) {
	if data.Accounts == nil {
		data.Accounts = map[string]Account{}
	}
	if data.Teams == nil {
		data.Teams = map[string]Team{}
	}
	if data.Invitations == nil {
		data.Invitations = map[string]Invitation{}
	}
	if data.Drafts == nil {
		data.Drafts = map[string]CompetitionDraft{}
	}
	if data.Published == nil {
		data.Published = map[string]CompetitionDraft{}
	}
	if data.Registrations == nil {
		data.Registrations = map[string][]string{}
	}
	if data.OAuthIdentities == nil {
		data.OAuthIdentities = map[string]string{}
	}
	if data.JoinRequests == nil {
		data.JoinRequests = map[string]JoinRequest{}
	}
	if data.NotificationsAt == nil {
		data.NotificationsAt = map[string]time.Time{}
	}
}

func changed(before, after any) bool {
	left, _ := json.Marshal(before)
	right, _ := json.Marshal(after)
	return string(left) != string(right)
}

// syncWorkspace orders writes so foreign keys and membership triggers see their parents first.
func syncWorkspace(ctx context.Context, tx pgx.Tx, before, after workspaceData) error {
	for id, account := range after.Accounts {
		if old, ok := before.Accounts[id]; !ok || changed(old, account) {
			if err := syncAccount(ctx, tx, account); err != nil {
				return fmt.Errorf("account %s: %w", id, err)
			}
		}
	}
	for key, userID := range after.OAuthIdentities {
		if _, ok := before.OAuthIdentities[key]; ok {
			continue
		}
		provider, subject, found := strings.Cut(key, ":")
		if !found {
			return fmt.Errorf("invalid OAuth identity key")
		}
		if _, err := tx.Exec(ctx, "INSERT INTO oauth_identities(provider,subject,user_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING", provider, subject, userID); err != nil {
			return err
		}
	}
	for id, draft := range after.Drafts {
		if old, ok := before.Drafts[id]; !ok || changed(old, draft) {
			if err := syncDraft(ctx, tx, draft); err != nil {
				return fmt.Errorf("draft %s: %w", id, err)
			}
		}
	}
	for id, snapshot := range after.Published {
		if old, ok := before.Published[id]; !ok || changed(old, snapshot) {
			if err := syncPublished(ctx, tx, snapshot, after.Drafts[id].Owner); err != nil {
				return fmt.Errorf("published %s: %w", id, err)
			}
		}
	}
	// Bookmarks reference competitions, so they are written after published rows exist.
	for id, account := range after.Accounts {
		if old, ok := before.Accounts[id]; !ok || changed(old.Profile.SavedCompetitions, account.Profile.SavedCompetitions) {
			if err := syncBookmarks(ctx, tx, id, account.Profile.SavedCompetitions); err != nil {
				return fmt.Errorf("bookmarks %s: %w", id, err)
			}
		}
	}
	for id, saved := range after.Registrations {
		if !changed(before.Registrations[id], saved) {
			continue
		}
		if _, err := tx.Exec(ctx, "DELETE FROM competition_registrations WHERE user_id=$1", id); err != nil {
			return err
		}
		for _, competition := range saved {
			if _, err := tx.Exec(ctx, `INSERT INTO competition_registrations (user_id, competition_id)
SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM competitions WHERE id=$2) ON CONFLICT DO NOTHING`, id, competition); err != nil {
				return fmt.Errorf("registrations %s: %w", id, err)
			}
		}
	}
	for id := range before.Teams {
		if _, ok := after.Teams[id]; !ok {
			if _, err := tx.Exec(ctx, "DELETE FROM teams WHERE id=$1", id); err != nil {
				return err
			}
		}
	}
	for id, team := range after.Teams {
		old, existed := before.Teams[id]
		if existed && !changed(old, team) {
			continue
		}
		if err := syncTeam(ctx, tx, old, team, existed); err != nil {
			return fmt.Errorf("team %s: %w", id, err)
		}
	}
	for id := range before.Invitations {
		if _, ok := after.Invitations[id]; !ok {
			if _, err := tx.Exec(ctx, "DELETE FROM team_invitations WHERE id=$1", id); err != nil {
				return err
			}
		}
	}
	for id, invitation := range after.Invitations {
		if old, ok := before.Invitations[id]; ok && !changed(old, invitation) {
			continue
		}
		team, ok := after.Teams[invitation.TeamID]
		if !ok {
			continue // Its team was deleted in this change; the cascade already removed it.
		}
		_, err := tx.Exec(ctx, `INSERT INTO team_invitations (id, team_id, inviter_id, invitee_id, status, created_at)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (id) DO UPDATE SET status=EXCLUDED.status,
  responded_at = CASE WHEN team_invitations.status='pending' AND EXCLUDED.status<>'pending' THEN now() ELSE team_invitations.responded_at END`,
			invitation.ID, invitation.TeamID, team.OwnerID, invitation.RecipientID, invitation.Status, invitation.CreatedAt)
		if err != nil {
			return fmt.Errorf("invitation %s: %w", id, err)
		}
	}
	return nil
}

func syncAccount(ctx context.Context, tx pgx.Tx, account Account) error {
	p := account.Profile
	_, err := tx.Exec(ctx, `INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)
ON CONFLICT (id) DO UPDATE SET email=EXCLUDED.email, password_hash=EXCLUDED.password_hash`,
		p.ID, strings.ToLower(strings.TrimSpace(p.Email)), optionalText(account.PasswordHash))
	if err != nil {
		return err
	}
	var universityID *int64
	label := strings.TrimSpace(p.University)
	if label != "" {
		var id int64
		if err = tx.QueryRow(ctx, `INSERT INTO universities (canonical_name, normalized_name) VALUES ($1, lower($1))
ON CONFLICT (normalized_name) DO UPDATE SET normalized_name=EXCLUDED.normalized_name RETURNING id`, label).Scan(&id); err != nil {
			return err
		}
		universityID = &id
	}
	_, err = tx.Exec(ctx, `INSERT INTO profiles (user_id, display_name, avatar, university_id, university_label, major, bio, preferred_role, discoverable, looking_for_team, portfolio_url)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
ON CONFLICT (user_id) DO UPDATE SET display_name=EXCLUDED.display_name, avatar=EXCLUDED.avatar, university_id=EXCLUDED.university_id,
  university_label=EXCLUDED.university_label, major=EXCLUDED.major, bio=EXCLUDED.bio, preferred_role=EXCLUDED.preferred_role,
  discoverable=EXCLUDED.discoverable, looking_for_team=EXCLUDED.looking_for_team, portfolio_url=EXCLUDED.portfolio_url, updated_at=now()`,
		p.ID, p.Name, p.Avatar, universityID, label, p.Major, p.Bio, p.Role, p.Discoverable, p.Available, p.Portfolio)
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, "DELETE FROM profile_skills WHERE user_id=$1", p.ID); err != nil {
		return err
	}
	seen := map[string]bool{}
	for position, label := range p.Skills {
		slug := strings.ToLower(strings.TrimSpace(label))
		if slug == "" || seen[slug] {
			continue
		}
		seen[slug] = true
		var skill int64
		if err = tx.QueryRow(ctx, "INSERT INTO skills (slug, label) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id", slug, label).Scan(&skill); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, "INSERT INTO profile_skills (user_id, skill_id, label, position) VALUES ($1, $2, $3, $4)", p.ID, skill, label, position); err != nil {
			return err
		}
	}
	if _, err = tx.Exec(ctx, "DELETE FROM profile_interests WHERE user_id=$1", p.ID); err != nil {
		return err
	}
	seen = map[string]bool{}
	for position, label := range p.Interests {
		slug := strings.ToLower(strings.TrimSpace(label))
		if slug == "" || seen[slug] {
			continue
		}
		seen[slug] = true
		if _, err = tx.Exec(ctx, "INSERT INTO profile_interests (user_id, slug, label, position) VALUES ($1, $2, $3, $4)", p.ID, slug, label, position); err != nil {
			return err
		}
	}
	return nil
}

func syncBookmarks(ctx context.Context, tx pgx.Tx, userID string, saved []string) error {
	if _, err := tx.Exec(ctx, "DELETE FROM bookmarks WHERE user_id=$1", userID); err != nil {
		return err
	}
	for position, competition := range saved {
		tag, err := tx.Exec(ctx, `INSERT INTO bookmarks (user_id, competition_id, position)
SELECT $1, $2, $3 WHERE EXISTS (SELECT 1 FROM competitions WHERE id=$2) ON CONFLICT DO NOTHING`, userID, competition, position)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			log.Printf("Skipped bookmark to unknown competition for user %s", userID)
		}
	}
	return nil
}

func syncDraft(ctx context.Context, tx pgx.Tx, d CompetitionDraft) error {
	fields, err := json.Marshal(d.DraftFields)
	if err != nil {
		return err
	}
	if d.ReviewStatus == "" {
		d.ReviewStatus = "draft" // Drafts saved before review states existed.
	}
	_, err = tx.Exec(ctx, `INSERT INTO competition_drafts (id, owner_id, title, version, saved_at, review_status, review_note, submitted_version, poster_key, poster_media, fields)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, version=EXCLUDED.version, saved_at=EXCLUDED.saved_at, review_status=EXCLUDED.review_status,
  review_note=EXCLUDED.review_note, submitted_version=EXCLUDED.submitted_version, poster_key=EXCLUDED.poster_key, poster_media=EXCLUDED.poster_media, fields=EXCLUDED.fields`,
		d.ID, d.Owner, d.Title, d.Version, d.SavedAt, d.ReviewStatus, d.ReviewNote, d.SubmittedVersion, optionalText(d.PosterKey), optionalText(d.PosterMedia), fields)
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, "DELETE FROM competition_draft_revisions WHERE draft_id=$1", d.ID); err != nil {
		return err
	}
	for _, revision := range d.History {
		data, err := json.Marshal(revision.DraftFields)
		if err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, "INSERT INTO competition_draft_revisions (draft_id, version, saved_at, fields) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", d.ID, revision.Version, revision.SavedAt, data); err != nil {
			return err
		}
	}
	if _, err = tx.Exec(ctx, "DELETE FROM competition_draft_sources WHERE draft_id=$1", d.ID); err != nil {
		return err
	}
	for position, source := range d.Sources {
		if _, err = tx.Exec(ctx, "INSERT INTO competition_draft_sources (draft_id, storage_key, mime, position) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", d.ID, source.Key, source.Media, position); err != nil {
			return err
		}
	}
	return nil
}

func syncPublished(ctx context.Context, tx pgx.Tx, d CompetitionDraft, owner string) error {
	snapshot, err := json.Marshal(d)
	if err != nil {
		return err
	}
	category := d.Category
	if category == "" {
		category = "Other"
	}
	var min, max *int
	if d.TeamMin != nil {
		min = optionalSize(*d.TeamMin)
	}
	if d.TeamMax != nil {
		max = optionalSize(*d.TeamMax)
	}
	start, deadline := optionalDate(d.RegistrationStart), optionalDate(d.Deadline)
	if start != nil && deadline != nil && *deadline < *start {
		start = nil
	}
	// User submissions publish with an unknown university policy until a moderator verifies it,
	// matching publishedCompetition: teams cannot form on unverified rules.
	_, err = tx.Exec(ctx, `INSERT INTO competitions (id, slug, origin, status, title, organizer, category, description, registration_url, source_url,
  registration_start, registration_deadline, university_policy, team_min, team_max, snapshot, created_by, published_at)
VALUES ($1, $1, 'user', 'published', $2, $3, $4, $5, $6, $7, $8, $9, 'unknown', $10, $11, $12, $13, now())
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, organizer=EXCLUDED.organizer, category=EXCLUDED.category, description=EXCLUDED.description,
  registration_url=EXCLUDED.registration_url, source_url=EXCLUDED.source_url, registration_start=EXCLUDED.registration_start,
  registration_deadline=EXCLUDED.registration_deadline, team_min=EXCLUDED.team_min, team_max=EXCLUDED.team_max, snapshot=EXCLUDED.snapshot, updated_at=now()
WHERE competitions.origin = 'user'`,
		d.ID, d.Title, d.Organizer, category, d.Notes, optionalText(d.RegistrationURL), optionalText(d.SourceURL), start, deadline, min, max, snapshot, optionalText(owner))
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, "DELETE FROM competition_sources WHERE competition_id=$1", d.ID); err != nil {
		return err
	}
	for position, source := range draftSources(d) {
		if _, err = tx.Exec(ctx, "INSERT INTO competition_sources (competition_id, storage_key, mime, position) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", d.ID, source.Key, source.Media, position); err != nil {
			return err
		}
	}
	return nil
}

// syncTeam inserts only genuinely new members, so the membership trigger re-checks capacity and
// university rules for joins but does not re-judge existing members on a rename.
func syncTeam(ctx context.Context, tx pgx.Tx, old, team Team, existed bool) error {
	needed := team.NeededSkills
	if needed == nil {
		needed = []string{}
	}
	_, err := tx.Exec(ctx, `INSERT INTO teams (id, competition_id, owner_id, name, chat_link, recruiting, needed_skills, pitch) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (id) DO UPDATE SET owner_id=EXCLUDED.owner_id, name=EXCLUDED.name, chat_link=EXCLUDED.chat_link,
  recruiting=EXCLUDED.recruiting, needed_skills=EXCLUDED.needed_skills, pitch=EXCLUDED.pitch`,
		team.ID, team.CompetitionID, team.OwnerID, team.Name, team.ChatLink, team.Recruiting, needed, team.Pitch)
	if err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, "DELETE FROM team_members WHERE team_id=$1 AND NOT (user_id = ANY($2))", team.ID, team.Members); err != nil {
		return err
	}
	for position, member := range team.Members {
		if existed && contains(old.Members, member) {
			_, err = tx.Exec(ctx, "UPDATE team_members SET position=$3 WHERE team_id=$1 AND user_id=$2", team.ID, member, position)
		} else {
			_, err = tx.Exec(ctx, "INSERT INTO team_members (team_id, competition_id, user_id, position) VALUES ($1, $2, $3, $4)", team.ID, team.CompetitionID, member, position)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// loadRelational rebuilds the API's in-memory view from the tables.
func loadRelational(ctx context.Context, db *pgx.Conn) (workspaceData, error) {
	data := workspaceData{}
	normalizeWorkspace(&data)
	rows, err := db.Query(ctx, `SELECT u.id, u.email, coalesce(u.password_hash, ''), p.display_name, p.avatar, p.university_label, p.major, p.bio,
  p.preferred_role, p.discoverable, p.looking_for_team
FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.status = 'active'`)
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var a Account
		p := &a.Profile
		if err = rows.Scan(&p.ID, &p.Email, &a.PasswordHash, &p.Name, &p.Avatar, &p.University, &p.Major, &p.Bio, &p.Role, &p.Discoverable, &p.Available); err != nil {
			rows.Close()
			return data, err
		}
		p.Skills, p.Interests, p.SavedCompetitions = []string{}, []string{}, []string{}
		data.Accounts[p.ID] = a
	}
	rows.Close()
	if err = rows.Err(); err != nil {
		return data, err
	}
	appendTags := func(query string, apply func(*Profile, string)) error {
		rows, err := db.Query(ctx, query)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var id, value string
			if err := rows.Scan(&id, &value); err != nil {
				return err
			}
			if account, ok := data.Accounts[id]; ok {
				apply(&account.Profile, value)
				data.Accounts[id] = account
			}
		}
		return rows.Err()
	}
	if err = appendTags("SELECT user_id, label FROM profile_skills ORDER BY user_id, position", func(p *Profile, v string) { p.Skills = append(p.Skills, v) }); err != nil {
		return data, err
	}
	if err = appendTags("SELECT user_id, label FROM profile_interests ORDER BY user_id, position", func(p *Profile, v string) { p.Interests = append(p.Interests, v) }); err != nil {
		return data, err
	}
	if err = appendTags("SELECT user_id, competition_id FROM bookmarks ORDER BY user_id, position", func(p *Profile, v string) { p.SavedCompetitions = append(p.SavedCompetitions, v) }); err != nil {
		return data, err
	}

	rows, err = db.Query(ctx, "SELECT user_id, competition_id FROM competition_registrations ORDER BY user_id, created_at, competition_id")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var user, competition string
		if err = rows.Scan(&user, &competition); err != nil {
			rows.Close()
			return data, err
		}
		data.Registrations[user] = append(data.Registrations[user], competition)
	}
	rows.Close()

	rows, err = db.Query(ctx, "SELECT provider, subject, user_id FROM oauth_identities")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var provider, subject, user string
		if err = rows.Scan(&provider, &subject, &user); err != nil {
			rows.Close()
			return data, err
		}
		data.OAuthIdentities[provider+":"+subject] = user
	}
	rows.Close()

	rows, err = db.Query(ctx, "SELECT id, name, competition_id, owner_id FROM teams WHERE status = 'active'")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var t Team
		if err = rows.Scan(&t.ID, &t.Name, &t.CompetitionID, &t.OwnerID); err != nil {
			rows.Close()
			return data, err
		}
		t.Members = []string{}
		data.Teams[t.ID] = t
	}
	rows.Close()
	rows, err = db.Query(ctx, "SELECT team_id, user_id FROM team_members ORDER BY team_id, position")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var teamID, user string
		if err = rows.Scan(&teamID, &user); err != nil {
			rows.Close()
			return data, err
		}
		if t, ok := data.Teams[teamID]; ok {
			t.Members = append(t.Members, user)
			data.Teams[teamID] = t
		}
	}
	rows.Close()

	rows, err = db.Query(ctx, "SELECT id, team_id, invitee_id, status, created_at FROM team_invitations")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var i Invitation
		if err = rows.Scan(&i.ID, &i.TeamID, &i.RecipientID, &i.Status, &i.CreatedAt); err != nil {
			rows.Close()
			return data, err
		}
		i.CreatedAt = i.CreatedAt.UTC()
		data.Invitations[i.ID] = i
	}
	rows.Close()

	rows, err = db.Query(ctx, `SELECT id, owner_id, version, saved_at, review_status, review_note, submitted_version,
  coalesce(poster_key, ''), coalesce(poster_media, ''), fields FROM competition_drafts`)
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var d CompetitionDraft
		var fields []byte
		if err = rows.Scan(&d.ID, &d.Owner, &d.Version, &d.SavedAt, &d.ReviewStatus, &d.ReviewNote, &d.SubmittedVersion, &d.PosterKey, &d.PosterMedia, &fields); err != nil {
			rows.Close()
			return data, err
		}
		if err = json.Unmarshal(fields, &d.DraftFields); err != nil {
			rows.Close()
			return data, err
		}
		d.SavedAt = d.SavedAt.UTC()
		d.History = []DraftRevision{}
		data.Drafts[d.ID] = d
	}
	rows.Close()
	rows, err = db.Query(ctx, "SELECT draft_id, version, saved_at, fields FROM competition_draft_revisions ORDER BY draft_id, version")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var id string
		var r DraftRevision
		var fields []byte
		if err = rows.Scan(&id, &r.Version, &r.SavedAt, &fields); err != nil {
			rows.Close()
			return data, err
		}
		if err = json.Unmarshal(fields, &r.DraftFields); err != nil {
			rows.Close()
			return data, err
		}
		r.SavedAt = r.SavedAt.UTC()
		if d, ok := data.Drafts[id]; ok {
			d.History = append(d.History, r)
			data.Drafts[id] = d
		}
	}
	rows.Close()
	rows, err = db.Query(ctx, "SELECT draft_id, storage_key, mime FROM competition_draft_sources ORDER BY draft_id, position")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var id string
		var s DraftSource
		if err = rows.Scan(&id, &s.Key, &s.Media); err != nil {
			rows.Close()
			return data, err
		}
		if d, ok := data.Drafts[id]; ok {
			d.Sources = append(d.Sources, s)
			data.Drafts[id] = d
		}
	}
	rows.Close()

	rows, err = db.Query(ctx, "SELECT id, snapshot FROM competitions WHERE origin = 'user' AND status = 'published' AND snapshot IS NOT NULL")
	if err != nil {
		return data, err
	}
	for rows.Next() {
		var id string
		var snapshot []byte
		var d CompetitionDraft
		if err = rows.Scan(&id, &snapshot); err != nil {
			rows.Close()
			return data, err
		}
		if err = json.Unmarshal(snapshot, &d); err != nil {
			rows.Close()
			return data, err
		}
		data.Published[id] = d
	}
	rows.Close()
	return data, rows.Err()
}
