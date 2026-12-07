package main

import (
	"context"
	"errors"
	"log"
	"sort"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Repo is the storage boundary for handlers. Each handler runs its reads and writes inside
// one Repo transaction:
//   - memRepo works on the development file store under a process mutex (single process only);
//   - pgRepo runs on a PostgreSQL transaction per request, with row locks on the rows it will
//     change, so several API instances can share one database. Database constraints and
//     triggers re-check team capacity, university rules and duplicate invitations.
type Repo interface {
	Account(id string, forUpdate bool) (Account, bool, error)
	AccountByEmail(email string) (Account, bool, error)
	SaveAccount(account Account) error // profile, tags and bookmarks
	DiscoverableAccounts() ([]Account, error)
	OAuthUser(key string) (string, bool, error)
	LinkOAuth(key, userID string) error

	Session(key string) (string, bool, error)
	SaveSession(key string, current session, replaces string) error
	DeleteSession(key string) error

	Team(id string, forUpdate bool) (Team, bool, error)
	TeamsOf(userID string) ([]Team, error)
	CompetitionMembers(competitionID string) (map[string]bool, error)
	SaveTeam(before *Team, team Team) error
	DeleteTeam(id string) error // also removes its invitations

	Invitation(id string, forUpdate bool) (Invitation, bool, error)
	PendingInvitation(teamID, userID string) (Invitation, bool, error)
	InvitationsInvolving(userID string) ([]Invitation, error) // recipient or team owner
	SaveInvitation(invitation Invitation, inviterID string) error

	Draft(id string, forUpdate bool) (CompetitionDraft, bool, error)
	DraftsByOwner(owner string) ([]CompetitionDraft, error)
	PendingDrafts() ([]CompetitionDraft, error)
	SaveDraft(draft CompetitionDraft) error
	Published(id string) (CompetitionDraft, bool, error)
	AllPublished() ([]CompetitionDraft, error)
	Publish(snapshot CompetitionDraft, owner string) error
	// Registrations lists the competitions a user marked as registered, oldest first.
	Registrations(userID string) ([]string, error)
	SetRegistration(userID, competitionID string, registered bool) error

	// Team finding (team_finding.go).
	RecruitingTeams(competitionID string) ([]Team, error)
	JoinRequest(id string, forUpdate bool) (JoinRequest, bool, error)
	PendingJoinRequest(teamID, userID string) (JoinRequest, bool, error)
	JoinRequestsInvolving(userID string) ([]JoinRequest, error) // requester or team owner
	SaveJoinRequest(request JoinRequest) error
	NotificationsSeen(userID string) (time.Time, error)
	MarkNotificationsSeen(userID string, at time.Time) error
}

// apiError carries an HTTP status out of a transaction; the transaction is rolled back.
type apiError struct {
	status  int
	message string
}

func (e apiError) Error() string { return e.message }
func reject(status int, message string) error {
	return apiError{status, message}
}

// withRepo runs fn in one transaction. Writes are persisted only when fn returns nil.
func (w *Workspace) withRepo(ctx context.Context, write bool, fn func(Repo) error) error {
	if w.pool == nil {
		w.dataMu.Lock()
		defer w.dataMu.Unlock()
		if !write {
			return fn(memRepo{w})
		}
		return w.commit(func() error { return fn(memRepo{w}) })
	}
	var err error
	for attempt := 0; attempt < 4; attempt++ {
		err = w.pgTransaction(ctx, write, fn)
		if !retryable(err) {
			return err
		}
		time.Sleep(time.Duration(attempt+1) * 15 * time.Millisecond)
	}
	return err
}

func (w *Workspace) pgTransaction(ctx context.Context, write bool, fn func(Repo) error) error {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	conn, err := w.pool.acquire(ctx)
	if err != nil {
		return err
	}
	defer w.pool.release(conn)
	options := pgx.TxOptions{}
	if !write {
		options.AccessMode = pgx.ReadOnly
	}
	tx, err := conn.BeginTx(ctx, options)
	if err != nil {
		return err
	}
	if err = fn(&pgRepo{ctx: ctx, tx: tx}); err != nil {
		tx.Rollback(ctx)
		return err
	}
	return tx.Commit(ctx)
}

func retryable(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && (pg.Code == "40001" || pg.Code == "40P01")
}

// constraintMessages turns database rule violations into the same messages Go checks give.
var constraintMessages = map[string]string{
	"users_email_key":                        "Email is already registered",
	"team_members_one_team_per_competition":  "Already in another team for this competition",
	"team_members_pkey":                      "Already a member",
	"team_members_capacity":                  "Team is full",
	"team_members_same_university":           "This competition requires the same university",
	"team_members_policy_confirmed":          "University rules are unconfirmed; invitations are blocked",
	"team_members_university_required":       "University is required",
	"profiles_same_university_locked":        "University cannot change while in a same-university team",
	"profiles_discoverable_needs_university": "Add university and skills before enabling discovery",
	"team_invitations_one_pending":           "An invitation is already pending",
}

func conflictMessage(err error) (string, bool) {
	var pg *pgconn.PgError
	if !errors.As(err, &pg) || (pg.Code != "23505" && pg.Code != "23514" && pg.Code != "23503") {
		return "", false
	}
	if message, ok := constraintMessages[pg.ConstraintName]; ok {
		return message, true
	}
	return "This changed at the same time elsewhere. Reload and try again.", true
}

// write runs fn in a write transaction and answers the request when it fails.
func (w *Workspace) write(c *gin.Context, failure string, fn func(Repo) error) bool {
	return w.answer(c, failure, w.withRepo(c.Request.Context(), true, fn))
}
func (w *Workspace) read(c *gin.Context, fn func(Repo) error) bool {
	return w.answer(c, "Data could not be loaded. Please retry.", w.withRepo(c.Request.Context(), false, fn))
}
func (w *Workspace) answer(c *gin.Context, failure string, err error) bool {
	if err == nil {
		return true
	}
	var api apiError
	if errors.As(err, &api) {
		fail(c, api.status, api.message)
		return false
	}
	if message, ok := conflictMessage(err); ok {
		fail(c, 409, message)
		return false
	}
	log.Printf("Storage failure: %v", err)
	fail(c, 500, failure)
	return false
}

// memRepo: development file store. Callers hold dataMu; writes go through commit.
type memRepo struct{ w *Workspace }

func (m memRepo) Account(id string, _ bool) (Account, bool, error) {
	a, ok := m.w.data.Accounts[id]
	return a, ok, nil
}
func (m memRepo) AccountByEmail(email string) (Account, bool, error) {
	for _, a := range m.w.data.Accounts {
		if a.Profile.Email == email {
			return a, true, nil
		}
	}
	return Account{}, false, nil
}
func (m memRepo) SaveAccount(a Account) error {
	m.w.data.Accounts[a.Profile.ID] = a
	return nil
}
func (m memRepo) DiscoverableAccounts() ([]Account, error) {
	result := []Account{}
	for _, a := range m.w.data.Accounts {
		if a.Profile.Discoverable && a.Profile.Available {
			result = append(result, a)
		}
	}
	return result, nil
}
func (m memRepo) OAuthUser(key string) (string, bool, error) {
	id, ok := m.w.data.OAuthIdentities[key]
	return id, ok, nil
}
func (m memRepo) LinkOAuth(key, userID string) error {
	m.w.data.OAuthIdentities[key] = userID
	return nil
}
func (m memRepo) Session(key string) (string, bool, error) {
	m.w.mutex.Lock()
	defer m.w.mutex.Unlock()
	current, ok := m.w.sessions[key]
	if ok && time.Now().After(current.Expires) {
		delete(m.w.sessions, key)
		ok = false
	}
	return current.UserID, ok, nil
}
func (m memRepo) SaveSession(key string, current session, replaces string) error {
	m.w.mutex.Lock()
	defer m.w.mutex.Unlock()
	delete(m.w.sessions, replaces)
	m.w.sessions[key] = current
	return nil
}
func (m memRepo) DeleteSession(key string) error {
	m.w.mutex.Lock()
	defer m.w.mutex.Unlock()
	delete(m.w.sessions, key)
	return nil
}
func (m memRepo) Team(id string, _ bool) (Team, bool, error) {
	t, ok := m.w.data.Teams[id]
	if ok {
		t.Members = append([]string{}, t.Members...)
	}
	return t, ok, nil
}
func (m memRepo) TeamsOf(userID string) ([]Team, error) {
	result := []Team{}
	for _, t := range m.w.data.Teams {
		if contains(t.Members, userID) {
			result = append(result, t)
		}
	}
	return result, nil
}
func (m memRepo) CompetitionMembers(competitionID string) (map[string]bool, error) {
	result := map[string]bool{}
	for _, t := range m.w.data.Teams {
		if t.CompetitionID == competitionID {
			for _, member := range t.Members {
				result[member] = true
			}
		}
	}
	return result, nil
}
func (m memRepo) SaveTeam(_ *Team, t Team) error {
	m.w.data.Teams[t.ID] = t
	return nil
}
func (m memRepo) DeleteTeam(id string) error {
	delete(m.w.data.Teams, id)
	for key, invitation := range m.w.data.Invitations {
		if invitation.TeamID == id {
			delete(m.w.data.Invitations, key)
		}
	}
	for key, request := range m.w.data.JoinRequests {
		if request.TeamID == id {
			delete(m.w.data.JoinRequests, key)
		}
	}
	return nil
}
func (m memRepo) Invitation(id string, _ bool) (Invitation, bool, error) {
	i, ok := m.w.data.Invitations[id]
	return i, ok, nil
}
func (m memRepo) PendingInvitation(teamID, userID string) (Invitation, bool, error) {
	for _, i := range m.w.data.Invitations {
		if i.TeamID == teamID && i.RecipientID == userID && i.Status == "pending" {
			return i, true, nil
		}
	}
	return Invitation{}, false, nil
}
func (m memRepo) InvitationsInvolving(userID string) ([]Invitation, error) {
	result := []Invitation{}
	for _, i := range m.w.data.Invitations {
		if i.RecipientID == userID || m.w.data.Teams[i.TeamID].OwnerID == userID {
			result = append(result, i)
		}
	}
	return result, nil
}
func (m memRepo) SaveInvitation(i Invitation, _ string) error {
	m.w.data.Invitations[i.ID] = i
	return nil
}
func (m memRepo) Draft(id string, _ bool) (CompetitionDraft, bool, error) {
	d, ok := m.w.data.Drafts[id]
	return d, ok, nil
}
func (m memRepo) DraftsByOwner(owner string) ([]CompetitionDraft, error) {
	result := []CompetitionDraft{}
	for _, d := range m.w.data.Drafts {
		if d.Owner == owner {
			result = append(result, d)
		}
	}
	return result, nil
}
func (m memRepo) PendingDrafts() ([]CompetitionDraft, error) {
	result := []CompetitionDraft{}
	for _, d := range m.w.data.Drafts {
		if d.ReviewStatus == "pending" {
			result = append(result, d)
		}
	}
	return result, nil
}
func (m memRepo) SaveDraft(d CompetitionDraft) error {
	m.w.data.Drafts[d.ID] = d
	return nil
}
func (m memRepo) Registrations(userID string) ([]string, error) {
	return append([]string{}, m.w.data.Registrations[userID]...), nil
}
func (m memRepo) SetRegistration(userID, competitionID string, registered bool) error {
	current := m.w.data.Registrations[userID]
	next := []string{}
	for _, id := range current {
		if id != competitionID {
			next = append(next, id)
		}
	}
	if registered {
		next = append(next, competitionID)
	}
	if len(next) == 0 {
		delete(m.w.data.Registrations, userID)
	} else {
		m.w.data.Registrations[userID] = next
	}
	return nil
}
func (m memRepo) Published(id string) (CompetitionDraft, bool, error) {
	d, ok := m.w.data.Published[id]
	return d, ok, nil
}
func (m memRepo) AllPublished() ([]CompetitionDraft, error) {
	result := []CompetitionDraft{}
	for _, d := range m.w.data.Published {
		result = append(result, d)
	}
	sort.Slice(result, func(i, j int) bool { return result[i].ID < result[j].ID })
	return result, nil
}
func (m memRepo) Publish(snapshot CompetitionDraft, _ string) error {
	if m.w.data.Published == nil {
		m.w.data.Published = map[string]CompetitionDraft{}
	}
	m.w.data.Published[snapshot.ID] = snapshot
	return nil
}
