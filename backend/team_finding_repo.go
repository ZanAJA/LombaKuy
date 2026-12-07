package main

import (
	"errors"
	"sort"
	"time"

	"github.com/jackc/pgx/v5"
)

// JoinRequest is a user's request to join a recruiting team; the team owner answers it.
type JoinRequest struct {
	ID          string     `json:"id"`
	TeamID      string     `json:"teamId"`
	UserID      string     `json:"userId"`
	Message     string     `json:"message"`
	Status      string     `json:"status"`
	CreatedAt   time.Time  `json:"createdAt"`
	RespondedAt *time.Time `json:"respondedAt,omitempty"`
}

// ---- development file store ----

func (m memRepo) RecruitingTeams(competitionID string) ([]Team, error) {
	result := []Team{}
	for _, t := range m.w.data.Teams {
		if t.CompetitionID == competitionID && t.Recruiting {
			t.Members = append([]string{}, t.Members...)
			result = append(result, t)
		}
	}
	sort.Slice(result, func(i, j int) bool { return result[i].ID < result[j].ID })
	return result, nil
}
func (m memRepo) JoinRequest(id string, _ bool) (JoinRequest, bool, error) {
	request, ok := m.w.data.JoinRequests[id]
	return request, ok, nil
}
func (m memRepo) PendingJoinRequest(teamID, userID string) (JoinRequest, bool, error) {
	for _, request := range m.w.data.JoinRequests {
		if request.TeamID == teamID && request.UserID == userID && request.Status == "pending" {
			return request, true, nil
		}
	}
	return JoinRequest{}, false, nil
}
func (m memRepo) JoinRequestsInvolving(userID string) ([]JoinRequest, error) {
	result := []JoinRequest{}
	for _, request := range m.w.data.JoinRequests {
		team, ok := m.w.data.Teams[request.TeamID]
		if request.UserID == userID || (ok && team.OwnerID == userID) {
			result = append(result, request)
		}
	}
	return result, nil
}
func (m memRepo) SaveJoinRequest(request JoinRequest) error {
	m.w.data.JoinRequests[request.ID] = request
	return nil
}
func (m memRepo) NotificationsSeen(userID string) (time.Time, error) {
	return m.w.data.NotificationsAt[userID], nil
}
func (m memRepo) MarkNotificationsSeen(userID string, at time.Time) error {
	m.w.data.NotificationsAt[userID] = at
	return nil
}

// ---- PostgreSQL ----

func (r *pgRepo) RecruitingTeams(competitionID string) ([]Team, error) {
	ids, err := r.teamIDs("SELECT id FROM teams WHERE competition_id = $1 AND recruiting AND status = 'active' ORDER BY id", competitionID)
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

const joinRequestSelect = "SELECT j.id, j.team_id, j.user_id, j.message, j.status, j.created_at, j.responded_at FROM team_join_requests j "

func (r *pgRepo) joinRequests(query string, args ...any) ([]JoinRequest, error) {
	rows, err := r.tx.Query(r.ctx, joinRequestSelect+query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []JoinRequest{}
	for rows.Next() {
		var j JoinRequest
		if err = rows.Scan(&j.ID, &j.TeamID, &j.UserID, &j.Message, &j.Status, &j.CreatedAt, &j.RespondedAt); err != nil {
			return nil, err
		}
		j.CreatedAt = j.CreatedAt.UTC()
		if j.RespondedAt != nil {
			at := j.RespondedAt.UTC()
			j.RespondedAt = &at
		}
		result = append(result, j)
	}
	return result, rows.Err()
}
func (r *pgRepo) JoinRequest(id string, forUpdate bool) (JoinRequest, bool, error) {
	found, err := r.joinRequests("WHERE j.id = $1"+lockClause(forUpdate, "j"), id)
	if err != nil || len(found) == 0 {
		return JoinRequest{}, false, err
	}
	return found[0], true, nil
}
func (r *pgRepo) PendingJoinRequest(teamID, userID string) (JoinRequest, bool, error) {
	found, err := r.joinRequests("WHERE j.team_id = $1 AND j.user_id = $2 AND j.status = 'pending'", teamID, userID)
	if err != nil || len(found) == 0 {
		return JoinRequest{}, false, err
	}
	return found[0], true, nil
}
func (r *pgRepo) JoinRequestsInvolving(userID string) ([]JoinRequest, error) {
	return r.joinRequests("JOIN teams t ON t.id = j.team_id WHERE j.user_id = $1 OR t.owner_id = $1", userID)
}
func (r *pgRepo) SaveJoinRequest(j JoinRequest) error {
	_, err := r.tx.Exec(r.ctx, `INSERT INTO team_join_requests (id, team_id, user_id, message, status, created_at, responded_at)
VALUES ($1, $2, $3, $4, $5, $6, $7)
ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, responded_at = EXCLUDED.responded_at`,
		j.ID, j.TeamID, j.UserID, j.Message, j.Status, j.CreatedAt, j.RespondedAt)
	return err
}
func (r *pgRepo) NotificationsSeen(userID string) (time.Time, error) {
	var at time.Time
	err := r.tx.QueryRow(r.ctx, "SELECT seen_at FROM notification_reads WHERE user_id = $1", userID).Scan(&at)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, nil
	}
	return at.UTC(), err
}
func (r *pgRepo) MarkNotificationsSeen(userID string, at time.Time) error {
	_, err := r.tx.Exec(r.ctx, `INSERT INTO notification_reads (user_id, seen_at) VALUES ($1, $2)
ON CONFLICT (user_id) DO UPDATE SET seen_at = GREATEST(notification_reads.seen_at, EXCLUDED.seen_at)`, userID, at)
	return err
}
