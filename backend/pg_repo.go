package main

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"sync"

	"github.com/jackc/pgx/v5"
)

// pgRepo reads and writes the normalized tables inside one request transaction.
// Methods called with forUpdate lock the row they return (SELECT ... FOR UPDATE), so
// concurrent requests on any API instance serialize on the same team, invitation or draft.
type pgRepo struct {
	ctx context.Context
	tx  pgx.Tx
}

func lockClause(forUpdate bool, table string) string {
	if forUpdate {
		return " FOR UPDATE OF " + table
	}
	return ""
}

const accountSelect = `SELECT u.id, u.email, coalesce(u.password_hash, ''), p.display_name, p.avatar, p.university_label,
  p.major, p.bio, p.preferred_role, p.discoverable, p.looking_for_team,
  coalesce((SELECT array_agg(s.label ORDER BY s.position) FROM profile_skills s WHERE s.user_id = u.id), '{}'),
  coalesce((SELECT array_agg(i.label ORDER BY i.position) FROM profile_interests i WHERE i.user_id = u.id), '{}'),
  coalesce((SELECT array_agg(b.competition_id ORDER BY b.position) FROM bookmarks b WHERE b.user_id = u.id), '{}'),
  p.portfolio_url
FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.status = 'active' AND `

func (r *pgRepo) accounts(where string, args ...any) ([]Account, error) {
	rows, err := r.tx.Query(r.ctx, accountSelect+where, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []Account{}
	for rows.Next() {
		var a Account
		p := &a.Profile
		if err = rows.Scan(&p.ID, &p.Email, &a.PasswordHash, &p.Name, &p.Avatar, &p.University, &p.Major, &p.Bio, &p.Role,
			&p.Discoverable, &p.Available, &p.Skills, &p.Interests, &p.SavedCompetitions, &p.Portfolio); err != nil {
			return nil, err
		}
		result = append(result, a)
	}
	return result, rows.Err()
}
func (r *pgRepo) oneAccount(where string, args ...any) (Account, bool, error) {
	found, err := r.accounts(where, args...)
	if err != nil || len(found) == 0 {
		return Account{}, false, err
	}
	return found[0], true, nil
}
func (r *pgRepo) Account(id string, forUpdate bool) (Account, bool, error) {
	return r.oneAccount("u.id = $1"+lockClause(forUpdate, "u"), id)
}
func (r *pgRepo) AccountByEmail(email string) (Account, bool, error) {
	return r.oneAccount("u.email = $1", strings.ToLower(strings.TrimSpace(email)))
}
func (r *pgRepo) SaveAccount(a Account) error {
	if err := syncAccount(r.ctx, r.tx, a); err != nil {
		return err
	}
	return syncBookmarks(r.ctx, r.tx, a.Profile.ID, a.Profile.SavedCompetitions)
}
func (r *pgRepo) DiscoverableAccounts() ([]Account, error) {
	return r.accounts("p.discoverable AND p.looking_for_team")
}
func (r *pgRepo) OAuthUser(key string) (string, bool, error) {
	provider, subject, _ := strings.Cut(key, ":")
	var id string
	err := r.tx.QueryRow(r.ctx, "SELECT user_id FROM oauth_identities WHERE provider = $1 AND subject = $2", provider, subject).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", false, nil
	}
	return id, err == nil, err
}
func (r *pgRepo) LinkOAuth(key, userID string) error {
	provider, subject, found := strings.Cut(key, ":")
	if !found {
		return errors.New("invalid OAuth identity key")
	}
	_, err := r.tx.Exec(r.ctx, "INSERT INTO oauth_identities (provider, subject, user_id) VALUES ($1, $2, $3)", provider, subject, userID)
	return err
}

func (r *pgRepo) Session(key string) (string, bool, error) {
	var id string
	err := r.tx.QueryRow(r.ctx, `SELECT s.user_id FROM sessions s JOIN users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status = 'active'`, key).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", false, nil
	}
	return id, err == nil, err
}
func (r *pgRepo) SaveSession(key string, current session, replaces string) error {
	if _, err := r.tx.Exec(r.ctx, "DELETE FROM sessions WHERE token_hash = $1 OR expires_at <= now()", replaces); err != nil {
		return err
	}
	_, err := r.tx.Exec(r.ctx, "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", key, current.UserID, current.Expires)
	return err
}
func (r *pgRepo) DeleteSession(key string) error {
	_, err := r.tx.Exec(r.ctx, "DELETE FROM sessions WHERE token_hash = $1", key)
	return err
}

func (r *pgRepo) Team(id string, forUpdate bool) (Team, bool, error) {
	var t Team
	err := r.tx.QueryRow(r.ctx, "SELECT t.id, t.name, t.competition_id, t.owner_id, t.chat_link, t.recruiting, t.needed_skills, t.pitch FROM teams t WHERE t.id = $1 AND t.status = 'active'"+lockClause(forUpdate, "t"), id).
		Scan(&t.ID, &t.Name, &t.CompetitionID, &t.OwnerID, &t.ChatLink, &t.Recruiting, &t.NeededSkills, &t.Pitch)
	if errors.Is(err, pgx.ErrNoRows) {
		return Team{}, false, nil
	}
	if err != nil {
		return Team{}, false, err
	}
	t.Members = []string{}
	rows, err := r.tx.Query(r.ctx, "SELECT user_id FROM team_members WHERE team_id = $1 ORDER BY position, joined_at", id)
	if err != nil {
		return Team{}, false, err
	}
	defer rows.Close()
	for rows.Next() {
		var member string
		if err = rows.Scan(&member); err != nil {
			return Team{}, false, err
		}
		t.Members = append(t.Members, member)
	}
	return t, true, rows.Err()
}
func (r *pgRepo) teamIDs(query string, args ...any) ([]string, error) {
	rows, err := r.tx.Query(r.ctx, query, args...)
	if err != nil {
		return nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	return ids, err
}
func (r *pgRepo) TeamsOf(userID string) ([]Team, error) {
	ids, err := r.teamIDs("SELECT team_id FROM team_members WHERE user_id = $1 ORDER BY team_id", userID)
	if err != nil {
		return nil, err
	}
	result := []Team{}
	for _, id := range ids {
		if t, ok, err := r.Team(id, false); err != nil {
			return nil, err
		} else if ok {
			result = append(result, t)
		}
	}
	return result, nil
}
func (r *pgRepo) CompetitionMembers(competitionID string) (map[string]bool, error) {
	ids, err := r.teamIDs("SELECT user_id FROM team_members WHERE competition_id = $1", competitionID)
	result := map[string]bool{}
	for _, id := range ids {
		result[id] = true
	}
	return result, err
}
func (r *pgRepo) SaveTeam(before *Team, t Team) error {
	if before == nil {
		return syncTeam(r.ctx, r.tx, Team{}, t, false)
	}
	return syncTeam(r.ctx, r.tx, *before, t, true)
}
func (r *pgRepo) DeleteTeam(id string) error {
	_, err := r.tx.Exec(r.ctx, "DELETE FROM teams WHERE id = $1", id)
	return err
}

const invitationSelect = "SELECT i.id, i.team_id, i.invitee_id, i.status, i.created_at, i.responded_at FROM team_invitations i "

func (r *pgRepo) invitations(query string, args ...any) ([]Invitation, error) {
	rows, err := r.tx.Query(r.ctx, invitationSelect+query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []Invitation{}
	for rows.Next() {
		var i Invitation
		if err = rows.Scan(&i.ID, &i.TeamID, &i.RecipientID, &i.Status, &i.CreatedAt, &i.RespondedAt); err != nil {
			return nil, err
		}
		i.CreatedAt = i.CreatedAt.UTC()
		if i.RespondedAt != nil {
			at := i.RespondedAt.UTC()
			i.RespondedAt = &at
		}
		result = append(result, i)
	}
	return result, rows.Err()
}
func (r *pgRepo) Invitation(id string, forUpdate bool) (Invitation, bool, error) {
	found, err := r.invitations("WHERE i.id = $1"+lockClause(forUpdate, "i"), id)
	if err != nil || len(found) == 0 {
		return Invitation{}, false, err
	}
	return found[0], true, nil
}
func (r *pgRepo) PendingInvitation(teamID, userID string) (Invitation, bool, error) {
	found, err := r.invitations("WHERE i.team_id = $1 AND i.invitee_id = $2 AND i.status = 'pending'", teamID, userID)
	if err != nil || len(found) == 0 {
		return Invitation{}, false, err
	}
	return found[0], true, nil
}
func (r *pgRepo) InvitationsInvolving(userID string) ([]Invitation, error) {
	return r.invitations("JOIN teams t ON t.id = i.team_id WHERE i.invitee_id = $1 OR t.owner_id = $1", userID)
}
func (r *pgRepo) SaveInvitation(i Invitation, inviterID string) error {
	_, err := r.tx.Exec(r.ctx, `INSERT INTO team_invitations (id, team_id, inviter_id, invitee_id, status, created_at, responded_at)
VALUES ($1, $2, $3, $4, $5, $6, $7)
ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status,
  responded_at = CASE WHEN team_invitations.status = 'pending' AND EXCLUDED.status <> 'pending' THEN coalesce(EXCLUDED.responded_at, now()) ELSE team_invitations.responded_at END`,
		i.ID, i.TeamID, inviterID, i.RecipientID, i.Status, i.CreatedAt, i.RespondedAt)
	return err
}

func (r *pgRepo) Draft(id string, forUpdate bool) (CompetitionDraft, bool, error) {
	var d CompetitionDraft
	var fields []byte
	err := r.tx.QueryRow(r.ctx, `SELECT d.id, d.owner_id, d.version, d.saved_at, d.review_status, d.review_note, d.submitted_version,
  coalesce(d.poster_key, ''), coalesce(d.poster_media, ''), d.fields FROM competition_drafts d WHERE d.id = $1`+lockClause(forUpdate, "d"), id).
		Scan(&d.ID, &d.Owner, &d.Version, &d.SavedAt, &d.ReviewStatus, &d.ReviewNote, &d.SubmittedVersion, &d.PosterKey, &d.PosterMedia, &fields)
	if errors.Is(err, pgx.ErrNoRows) {
		return d, false, nil
	}
	if err != nil {
		return d, false, err
	}
	if err = json.Unmarshal(fields, &d.DraftFields); err != nil {
		return d, false, err
	}
	d.SavedAt = d.SavedAt.UTC()
	d.History = []DraftRevision{}
	rows, err := r.tx.Query(r.ctx, "SELECT version, saved_at, fields FROM competition_draft_revisions WHERE draft_id = $1 ORDER BY version", id)
	if err != nil {
		return d, false, err
	}
	for rows.Next() {
		var revision DraftRevision
		var data []byte
		if err = rows.Scan(&revision.Version, &revision.SavedAt, &data); err == nil {
			err = json.Unmarshal(data, &revision.DraftFields)
		}
		if err != nil {
			rows.Close()
			return d, false, err
		}
		revision.SavedAt = revision.SavedAt.UTC()
		d.History = append(d.History, revision)
	}
	rows.Close()
	rows, err = r.tx.Query(r.ctx, "SELECT storage_key, mime FROM competition_draft_sources WHERE draft_id = $1 ORDER BY position", id)
	if err != nil {
		return d, false, err
	}
	defer rows.Close()
	for rows.Next() {
		var source DraftSource
		if err = rows.Scan(&source.Key, &source.Media); err != nil {
			return d, false, err
		}
		d.Sources = append(d.Sources, source)
	}
	return d, true, rows.Err()
}
func (r *pgRepo) drafts(query string, args ...any) ([]CompetitionDraft, error) {
	ids, err := r.teamIDs(query, args...)
	if err != nil {
		return nil, err
	}
	result := []CompetitionDraft{}
	for _, id := range ids {
		if d, ok, err := r.Draft(id, false); err != nil {
			return nil, err
		} else if ok {
			result = append(result, d)
		}
	}
	return result, nil
}
func (r *pgRepo) DraftsByOwner(owner string) ([]CompetitionDraft, error) {
	return r.drafts("SELECT id FROM competition_drafts WHERE owner_id = $1", owner)
}
func (r *pgRepo) PendingDrafts() ([]CompetitionDraft, error) {
	return r.drafts("SELECT id FROM competition_drafts WHERE review_status = 'pending'")
}
func (r *pgRepo) SaveDraft(d CompetitionDraft) error {
	return syncDraft(r.ctx, r.tx, d)
}
func (r *pgRepo) published(where string, args ...any) ([]CompetitionDraft, error) {
	rows, err := r.tx.Query(r.ctx, "SELECT snapshot FROM competitions WHERE origin = 'user' AND status = 'published' AND snapshot IS NOT NULL "+where, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []CompetitionDraft{}
	for rows.Next() {
		var data []byte
		var d CompetitionDraft
		if err = rows.Scan(&data); err == nil {
			err = json.Unmarshal(data, &d)
		}
		if err != nil {
			return nil, err
		}
		result = append(result, d)
	}
	return result, rows.Err()
}
func (r *pgRepo) Published(id string) (CompetitionDraft, bool, error) {
	found, err := r.published("AND id = $1", id)
	if err != nil || len(found) == 0 {
		return CompetitionDraft{}, false, err
	}
	return found[0], true, nil
}
func (r *pgRepo) AllPublished() ([]CompetitionDraft, error) {
	return r.published("ORDER BY id")
}
func (r *pgRepo) Registrations(userID string) ([]string, error) {
	rows, err := r.tx.Query(r.ctx, "SELECT competition_id FROM competition_registrations WHERE user_id = $1 ORDER BY created_at, competition_id", userID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
func (r *pgRepo) SetRegistration(userID, competitionID string, registered bool) error {
	if !registered {
		_, err := r.tx.Exec(r.ctx, "DELETE FROM competition_registrations WHERE user_id = $1 AND competition_id = $2", userID, competitionID)
		return err
	}
	_, err := r.tx.Exec(r.ctx, "INSERT INTO competition_registrations (user_id, competition_id) VALUES ($1, $2) ON CONFLICT (user_id, competition_id) DO NOTHING", userID, competitionID)
	return err
}
func (r *pgRepo) Publish(snapshot CompetitionDraft, owner string) error {
	return syncPublished(r.ctx, r.tx, snapshot, owner)
}

// connPool is a small bounded pool of pgx connections (pgxpool is not vendored offline).
type connPool struct {
	url   string
	slots chan struct{}
	mu    sync.Mutex
	idle  []*pgx.Conn
}

func newConnPool(url string, size int) *connPool {
	return &connPool{url: url, slots: make(chan struct{}, size)}
}
func (p *connPool) acquire(ctx context.Context) (*pgx.Conn, error) {
	select {
	case p.slots <- struct{}{}:
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	p.mu.Lock()
	for len(p.idle) > 0 {
		conn := p.idle[len(p.idle)-1]
		p.idle = p.idle[:len(p.idle)-1]
		if !conn.IsClosed() {
			p.mu.Unlock()
			return conn, nil
		}
	}
	p.mu.Unlock()
	conn, err := pgx.Connect(ctx, p.url)
	if err != nil {
		<-p.slots
		return nil, errors.New("PostgreSQL connection failed")
	}
	return conn, nil
}
func (p *connPool) release(conn *pgx.Conn) {
	p.mu.Lock()
	if !conn.IsClosed() && conn.PgConn().TxStatus() == 'I' {
		p.idle = append(p.idle, conn)
	} else {
		conn.Close(context.Background())
	}
	p.mu.Unlock()
	<-p.slots
}
func (p *connPool) close() {
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, conn := range p.idle {
		conn.Close(context.Background())
	}
	p.idle = nil
}
