package main

import (
	"fmt"
	"net/url"
	"sort"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// Team finding: team settings (chat link, recruiting), join requests, public profiles,
// explainable match scores and in-app notifications.

func (w *Workspace) teamFindingRoutes(api *gin.RouterGroup) {
	api.GET("/profiles/:id", w.auth, w.viewProfile)
	api.PUT("/profile/me/portfolio", w.auth, w.updatePortfolio)
	api.GET("/competitions/:id/teams", w.auth, w.recruitingTeams)
	api.POST("/teams/:id/requests", w.auth, w.requestToJoin)
	api.POST("/join-requests/:id/respond", w.auth, w.respondToJoinRequest)
	api.GET("/notifications", w.auth, w.notifications)
	api.POST("/notifications/seen", w.auth, w.markNotificationsSeen)
}

// competitionFor resolves a published user competition first, then the catalog.
func competitionFor(r Repo, id string) (Competition, error) {
	d, found, err := r.Published(id)
	if err != nil {
		return Competition{}, err
	}
	if found {
		return publishedCompetition(d), nil
	}
	item, _ := getCompetition(id)
	return catalogState(item), nil
}

var chatHosts = []string{"chat.whatsapp.com", "wa.me", "discord.gg", "discord.com", "t.me", "line.me", "meet.google.com"}

// cleanLink accepts an empty value or an https URL; chat links must point to a known chat service.
func cleanLink(raw string, chatOnly bool) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", nil
	}
	if len(raw) > 300 {
		return "", fmt.Errorf("Link must be shorter than 300 characters")
	}
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Host == "" || parsed.User != nil || (parsed.Scheme != "https" && (chatOnly || parsed.Scheme != "http")) {
		return "", fmt.Errorf("Use a full link that starts with https://")
	}
	if chatOnly {
		host := strings.ToLower(parsed.Hostname())
		for _, allowed := range chatHosts {
			if host == allowed || strings.HasSuffix(host, "."+allowed) {
				return parsed.String(), nil
			}
		}
		return "", fmt.Errorf("Use a WhatsApp, Discord, Telegram, LINE or Google Meet link")
	}
	return parsed.String(), nil
}

// updateTeamSettings is the "settings" action of manageTeam: owner only.
func updateTeamSettings(team *Team, chatLink, pitch string, recruiting bool, needed []string) error {
	link, err := cleanLink(chatLink, true)
	if err != nil {
		return reject(400, err.Error())
	}
	pitch = strings.TrimSpace(pitch)
	if len([]rune(pitch)) > 500 {
		return reject(400, "Team description must be 500 characters or fewer")
	}
	skills, err := cleanTags(needed)
	if err != nil {
		return reject(400, err.Error())
	}
	if len(skills) > 10 {
		return reject(400, "List at most 10 needed skills")
	}
	team.ChatLink, team.Pitch, team.Recruiting, team.NeededSkills = link, pitch, recruiting, skills
	return nil
}

// ---- public profiles ----

type teamHistory struct {
	TeamName         string `json:"teamName"`
	CompetitionID    string `json:"competitionId"`
	CompetitionTitle string `json:"competitionTitle"`
	Role             string `json:"role"`
}

func (w *Workspace) viewProfile(c *gin.Context) {
	viewer, target := c.GetString("userID"), c.Param("id")
	var profile Profile
	history := []teamHistory{}
	if !w.read(c, func(r Repo) error {
		account, found, err := r.Account(target, false)
		if err != nil {
			return err
		}
		if !found {
			return reject(404, "Profile not found")
		}
		profile = account.Profile
		teams, err := r.TeamsOf(target)
		if err != nil {
			return err
		}
		related := viewer == target || profile.Discoverable
		for _, team := range teams {
			if contains(team.Members, viewer) {
				related = true
			}
		}
		if !related {
			// Someone who asked to join, or was invited to, the viewer's team may be viewed.
			requests, err := r.JoinRequestsInvolving(viewer)
			if err != nil {
				return err
			}
			for _, request := range requests {
				if request.UserID == target {
					related = true
				}
			}
			invitations, err := r.InvitationsInvolving(viewer)
			if err != nil {
				return err
			}
			for _, invitation := range invitations {
				if invitation.RecipientID == target {
					related = true
				}
			}
		}
		if !related {
			return reject(404, "Profile not found")
		}
		for _, team := range teams {
			competition, err := competitionFor(r, team.CompetitionID)
			if err != nil {
				return err
			}
			role := "Anggota"
			if team.OwnerID == target {
				role = "Ketua"
			}
			history = append(history, teamHistory{team.Name, team.CompetitionID, competition.Title, role})
		}
		return nil
	}) {
		return
	}
	sort.Slice(history, func(i, j int) bool { return history[i].CompetitionTitle < history[j].CompetitionTitle })
	// Never expose email or saved competitions of another user.
	c.JSON(200, gin.H{"id": profile.ID, "name": profile.Name, "avatar": profile.Avatar, "university": profile.University, "major": profile.Major,
		"bio": profile.Bio, "role": profile.Role, "skills": profile.Skills, "interests": profile.Interests, "portfolio": profile.Portfolio,
		"available": profile.Available, "discoverable": profile.Discoverable, "teams": history})
}

// ---- match scoring ----

type matchScore struct {
	Score   int      `json:"score"`
	Reasons []string `json:"reasons"`
	Matched []string `json:"matchedSkills"`
}

func lowerSet(values []string) map[string]string {
	set := map[string]string{}
	for _, value := range values {
		if key := strings.ToLower(strings.TrimSpace(value)); key != "" {
			set[key] = value
		}
	}
	return set
}

// scoreCandidate explains how a candidate could help a team. needed are the skills the team
// asked for; covered are skills the team already has; themes describe the competition.
func scoreCandidate(candidate Profile, needed, covered, themes []string) matchScore {
	result := matchScore{Reasons: []string{}, Matched: []string{}}
	neededSet, coveredSet, themeSet := lowerSet(needed), lowerSet(covered), lowerSet(themes)
	fresh := []string{}
	for _, skill := range candidate.Skills {
		key := strings.ToLower(strings.TrimSpace(skill))
		if _, ok := neededSet[key]; ok {
			result.Matched = append(result.Matched, skill)
		} else if _, ok := coveredSet[key]; !ok && key != "" {
			fresh = append(fresh, skill)
		}
	}
	themed := []string{}
	for _, interest := range append(append([]string{}, candidate.Interests...), candidate.Skills...) {
		if _, ok := themeSet[strings.ToLower(strings.TrimSpace(interest))]; ok && !contains(themed, interest) {
			themed = append(themed, interest)
		}
	}
	if len(neededSet) > 0 {
		result.Score += 60 * len(result.Matched) / len(neededSet)
	}
	result.Score += min(len(fresh)*8, 24)
	result.Score += min(len(themed)*8, 16)
	if result.Score > 100 {
		result.Score = 100
	}
	if len(result.Matched) > 0 {
		result.Reasons = append(result.Reasons, "Punya skill yang dicari tim: "+strings.Join(result.Matched, ", "))
	}
	if len(fresh) > 0 {
		result.Reasons = append(result.Reasons, "Menambah skill baru untuk tim: "+strings.Join(fresh[:min(len(fresh), 4)], ", "))
	}
	if len(themed) > 0 {
		result.Reasons = append(result.Reasons, "Minat sesuai tema lomba: "+strings.Join(themed[:min(len(themed), 3)], ", "))
	}
	if len(result.Reasons) == 0 {
		result.Reasons = append(result.Reasons, "Memenuhi aturan lomba, tapi belum ada skill yang cocok dengan kebutuhan tim.")
	}
	return result
}

// ---- recruiting teams and join requests ----

func (w *Workspace) recruitingTeams(c *gin.Context) {
	viewer := c.GetString("userID")
	result := []gin.H{}
	if !w.read(c, func(r Repo) error {
		competition, err := competitionFor(r, c.Param("id"))
		if err != nil {
			return err
		}
		if competition.ID == "" {
			return reject(404, "Competition not found")
		}
		me, _, err := r.Account(viewer, false)
		if err != nil {
			return err
		}
		teams, err := r.RecruitingTeams(competition.ID)
		if err != nil {
			return err
		}
		joined, err := r.CompetitionMembers(competition.ID)
		if err != nil {
			return err
		}
		for _, team := range teams {
			members := []gin.H{}
			covered := []string{}
			blocked := ""
			for _, id := range team.Members {
				account, _, err := r.Account(id, false)
				if err != nil {
					return err
				}
				members = append(members, publicProfile(account.Profile))
				covered = append(covered, account.Profile.Skills...)
				if blocked == "" {
					if err := eligible(competition, account.Profile, me.Profile); err != nil {
						blocked = err.Error()
					}
				}
			}
			status := ""
			if pending, found, err := r.PendingJoinRequest(team.ID, viewer); err != nil {
				return err
			} else if found {
				status = pending.Status
			}
			switch {
			case contains(team.Members, viewer):
				blocked = "You are in this team"
			case joined[viewer]:
				blocked = "You already belong to a team for this competition"
			case len(team.Members) >= competition.TeamMax:
				blocked = "Team is full"
			}
			fit := scoreCandidate(me.Profile, team.NeededSkills, covered, competition.Themes)
			result = append(result, gin.H{"id": team.ID, "name": team.Name, "pitch": team.Pitch, "neededSkills": team.NeededSkills,
				"members": members, "capacity": competition.TeamMax, "minimum": competition.TeamMin, "requestStatus": status,
				"blockedReason": blocked, "fit": fit})
		}
		return nil
	}) {
		return
	}
	sort.SliceStable(result, func(i, j int) bool {
		return result[i]["fit"].(matchScore).Score > result[j]["fit"].(matchScore).Score
	})
	c.JSON(200, result)
}

func (w *Workspace) requestToJoin(c *gin.Context) {
	var input struct {
		Message string `json:"message"`
	}
	if c.ShouldBindJSON(&input) != nil {
		fail(c, 400, "Invalid request")
		return
	}
	input.Message = strings.TrimSpace(input.Message)
	if len([]rune(input.Message)) > 500 {
		fail(c, 400, "Message must be 500 characters or fewer")
		return
	}
	userID := c.GetString("userID")
	var request JoinRequest
	created := false
	if !w.write(c, "Request could not be sent", func(r Repo) error {
		team, ok, err := r.Team(c.Param("id"), true)
		if err != nil {
			return err
		}
		if !ok || !team.Recruiting {
			return reject(404, "This team is not accepting requests")
		}
		account, _, err := r.Account(userID, false)
		if err != nil {
			return err
		}
		competition, err := competitionFor(r, team.CompetitionID)
		if err != nil {
			return err
		}
		if err := checkJoin(r, competition, team, account.Profile); err != nil {
			return err
		}
		if existing, found, err := r.PendingJoinRequest(team.ID, userID); err != nil {
			return err
		} else if found {
			request = existing
			return nil
		}
		request = JoinRequest{ID: newID(), TeamID: team.ID, UserID: userID, Message: input.Message, Status: "pending", CreatedAt: time.Now().UTC()}
		created = true
		return r.SaveJoinRequest(request)
	}) {
		return
	}
	if created {
		c.JSON(201, request)
	} else {
		c.JSON(200, request)
	}
}

func (w *Workspace) respondToJoinRequest(c *gin.Context) {
	var input struct {
		Status string `json:"status"`
	}
	if c.ShouldBindJSON(&input) != nil || (input.Status != "accepted" && input.Status != "declined" && input.Status != "cancelled") {
		fail(c, 400, "Choose accepted, declined, or cancelled")
		return
	}
	userID := c.GetString("userID")
	var request JoinRequest
	if !w.write(c, "Response could not be saved", func(r Repo) error {
		var ok bool
		var err error
		// Lock order everywhere: request, then team.
		request, ok, err = r.JoinRequest(c.Param("id"), true)
		if err != nil {
			return err
		}
		team, teamFound, err := r.Team(request.TeamID, true)
		if err != nil {
			return err
		}
		if !ok || !teamFound || (input.Status == "cancelled" && request.UserID != userID) || (input.Status != "cancelled" && team.OwnerID != userID) {
			return reject(403, "Not your request")
		}
		if request.Status == input.Status {
			return nil
		}
		if request.Status != "pending" {
			return reject(409, "Request already resolved")
		}
		if input.Status == "accepted" {
			competition, err := competitionFor(r, team.CompetitionID)
			if err != nil {
				return err
			}
			account, _, err := r.Account(request.UserID, false)
			if err != nil {
				return err
			}
			if err := checkJoin(r, competition, team, account.Profile); err != nil {
				return err
			}
			before := team
			before.Members = append([]string{}, team.Members...)
			team.Members = append(team.Members, request.UserID)
			if len(team.Members) >= competition.TeamMax {
				team.Recruiting = false
			}
			if err := r.SaveTeam(&before, team); err != nil {
				return err
			}
		}
		now := time.Now().UTC()
		request.Status, request.RespondedAt = input.Status, &now
		return r.SaveJoinRequest(request)
	}) {
		return
	}
	c.JSON(200, request)
}

// ---- notifications ----

type notification struct {
	ID         string    `json:"id"`
	Kind       string    `json:"kind"`
	Title      string    `json:"title"`
	Body       string    `json:"body"`
	At         time.Time `json:"at"`
	View       string    `json:"view"` // frontend view to open
	Target     string    `json:"competitionId,omitempty"`
	Unread     bool      `json:"unread"`
	Actionable bool      `json:"actionable"`
}

var jakarta = func() *time.Location {
	if location, err := time.LoadLocation("Asia/Jakarta"); err == nil {
		return location
	}
	return time.FixedZone("WIB", 7*3600)
}()

// buildNotifications derives a user's notifications from invitations, join requests and the
// deadlines of competitions they joined, saved or registered for. Nothing is stored except
// when the list was last opened.
func buildNotifications(r Repo, userID string, now time.Time) ([]notification, error) {
	items := []notification{}
	names := map[string]string{}
	nameOf := func(id string) (string, error) {
		if name, ok := names[id]; ok {
			return name, nil
		}
		account, _, err := r.Account(id, false)
		names[id] = account.Profile.Name
		return account.Profile.Name, err
	}
	teamCache := map[string]Team{}
	teamOf := func(id string) (Team, error) {
		if team, ok := teamCache[id]; ok {
			return team, nil
		}
		team, _, err := r.Team(id, false)
		teamCache[id] = team
		return team, err
	}
	invitations, err := r.InvitationsInvolving(userID)
	if err != nil {
		return nil, err
	}
	for _, invitation := range invitations {
		team, err := teamOf(invitation.TeamID)
		if err != nil {
			return nil, err
		}
		if team.ID == "" {
			continue
		}
		if invitation.RecipientID == userID && invitation.Status == "pending" {
			owner, err := nameOf(team.OwnerID)
			if err != nil {
				return nil, err
			}
			items = append(items, notification{ID: "inv-" + invitation.ID, Kind: "invitation", Title: owner + " mengundang Anda", Body: "Bergabung ke tim " + team.Name, At: invitation.CreatedAt, View: "teams", Target: team.CompetitionID, Actionable: true})
		}
		if team.OwnerID == userID && invitation.RecipientID != userID && invitation.RespondedAt != nil && (invitation.Status == "accepted" || invitation.Status == "declined") {
			who, err := nameOf(invitation.RecipientID)
			if err != nil {
				return nil, err
			}
			verb := "menerima"
			if invitation.Status == "declined" {
				verb = "menolak"
			}
			items = append(items, notification{ID: "inv-" + invitation.ID + "-" + invitation.Status, Kind: "invitation_answered", Title: who + " " + verb + " undangan Anda", Body: "Tim " + team.Name, At: *invitation.RespondedAt, View: "teams", Target: team.CompetitionID})
		}
	}
	requests, err := r.JoinRequestsInvolving(userID)
	if err != nil {
		return nil, err
	}
	for _, request := range requests {
		team, err := teamOf(request.TeamID)
		if err != nil {
			return nil, err
		}
		if team.ID == "" {
			continue
		}
		if team.OwnerID == userID && request.UserID != userID && request.Status == "pending" {
			who, err := nameOf(request.UserID)
			if err != nil {
				return nil, err
			}
			items = append(items, notification{ID: "req-" + request.ID, Kind: "join_request", Title: who + " ingin bergabung", Body: "Ke tim " + team.Name, At: request.CreatedAt, View: "teams", Target: team.CompetitionID, Actionable: true})
		}
		if request.UserID == userID && request.RespondedAt != nil && (request.Status == "accepted" || request.Status == "declined") {
			title := "Permintaan Anda diterima"
			if request.Status == "declined" {
				title = "Permintaan Anda ditolak"
			}
			items = append(items, notification{ID: "req-" + request.ID + "-" + request.Status, Kind: "join_answered", Title: title, Body: "Tim " + team.Name, At: *request.RespondedAt, View: "teams", Target: team.CompetitionID})
		}
	}
	// Deadlines within the next 3 days for competitions the user follows.
	followed := map[string]bool{}
	account, _, err := r.Account(userID, false)
	if err != nil {
		return nil, err
	}
	for _, id := range account.Profile.SavedCompetitions {
		followed[id] = true
	}
	registered, err := r.Registrations(userID)
	if err != nil {
		return nil, err
	}
	for _, id := range registered {
		followed[id] = true
	}
	teams, err := r.TeamsOf(userID)
	if err != nil {
		return nil, err
	}
	for _, team := range teams {
		followed[team.CompetitionID] = true
	}
	today := now.In(jakarta)
	todayDate := time.Date(today.Year(), today.Month(), today.Day(), 0, 0, 0, 0, jakarta)
	for id := range followed {
		competition, err := competitionFor(r, id)
		if err != nil {
			return nil, err
		}
		deadline, err := time.ParseInLocation("2006-01-02", competition.RegistrationDeadline, jakarta)
		if competition.ID == "" || err != nil {
			continue
		}
		days := int(deadline.Sub(todayDate).Hours() / 24)
		if days < 0 || days > 3 {
			continue
		}
		when := fmt.Sprintf("dalam %d hari", days)
		if days == 0 {
			when = "hari ini"
		} else if days == 1 {
			when = "besok"
		}
		items = append(items, notification{ID: "deadline-" + id + "-" + competition.RegistrationDeadline, Kind: "deadline", Title: "Pendaftaran ditutup " + when, Body: competition.Title, At: deadline.AddDate(0, 0, -3), View: "detail", Target: id})
	}
	sort.Slice(items, func(i, j int) bool { return items[i].At.After(items[j].At) })
	if len(items) > 50 {
		items = items[:50]
	}
	return items, nil
}

func (w *Workspace) notifications(c *gin.Context) {
	userID := c.GetString("userID")
	var items []notification
	unread := 0
	if !w.read(c, func(r Repo) error {
		var err error
		if items, err = buildNotifications(r, userID, time.Now()); err != nil {
			return err
		}
		seen, err := r.NotificationsSeen(userID)
		if err != nil {
			return err
		}
		for i := range items {
			// Pending invitations and requests stay highlighted until answered.
			items[i].Unread = items[i].At.After(seen) || items[i].Actionable
			if items[i].At.After(seen) {
				unread++
			}
		}
		return nil
	}) {
		return
	}
	c.JSON(200, gin.H{"items": items, "unread": unread})
}

func (w *Workspace) markNotificationsSeen(c *gin.Context) {
	userID := c.GetString("userID")
	if !w.write(c, "Could not update notifications", func(r Repo) error {
		return r.MarkNotificationsSeen(userID, time.Now().UTC())
	}) {
		return
	}
	c.JSON(200, gin.H{"ok": true})
}

func nonNil(values []string) []string {
	if values == nil {
		return []string{}
	}
	return values
}

// updatePortfolio sets the public portfolio link on its own, so the full profile form
// (which does not know about it) can never erase it.
func (w *Workspace) updatePortfolio(c *gin.Context) {
	var input struct {
		Portfolio string `json:"portfolio"`
	}
	if c.ShouldBindJSON(&input) != nil {
		fail(c, 400, "Invalid portfolio link")
		return
	}
	link, err := cleanLink(input.Portfolio, false)
	if err != nil {
		fail(c, 400, err.Error())
		return
	}
	var profile Profile
	if !w.write(c, "Portfolio could not be saved", func(r Repo) error {
		account, found, err := r.Account(c.GetString("userID"), true)
		if err != nil {
			return err
		}
		if !found {
			return reject(401, "Please sign in.")
		}
		account.Profile.Portfolio = link
		profile = account.Profile
		return r.SaveAccount(account)
	}) {
		return
	}
	c.JSON(200, w.publicProfile(profile))
}
