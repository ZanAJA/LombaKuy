package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"log"
	"net/http"
	"net/mail"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type Profile struct {
	IsAdmin           bool     `json:"isAdmin"`
	ID                string   `json:"id"`
	Name              string   `json:"name"`
	Email             string   `json:"email"`
	Avatar            string   `json:"avatar"`
	University        string   `json:"university"`
	Major             string   `json:"major"`
	Bio               string   `json:"bio"`
	Role              string   `json:"role"`
	Skills            []string `json:"skills"`
	Interests         []string `json:"interests"`
	Discoverable      bool     `json:"discoverable"`
	Available         bool     `json:"available"`
	SavedCompetitions []string `json:"savedCompetitions"`
	Portfolio         string   `json:"portfolio"`
}
type Account struct {
	Profile      Profile `json:"profile"`
	PasswordHash string  `json:"passwordHash"`
}
type Team struct {
	ID            string   `json:"id"`
	Name          string   `json:"name"`
	CompetitionID string   `json:"competitionId"`
	OwnerID       string   `json:"ownerId"`
	Members       []string `json:"members"`
	ChatLink      string   `json:"chatLink,omitempty"`
	Recruiting    bool     `json:"recruiting,omitempty"`
	NeededSkills  []string `json:"neededSkills,omitempty"`
	Pitch         string   `json:"pitch,omitempty"`
}
type Invitation struct {
	ID          string     `json:"id"`
	TeamID      string     `json:"teamId"`
	RecipientID string     `json:"recipientId"`
	Status      string     `json:"status"`
	CreatedAt   time.Time  `json:"createdAt"`
	RespondedAt *time.Time `json:"respondedAt,omitempty"`
}
type workspaceData struct {
	Published       map[string]CompetitionDraft `json:"published"`
	OAuthIdentities map[string]string           `json:"oauthIdentities,omitempty"`
	Drafts          map[string]CompetitionDraft `json:"drafts"`
	Accounts        map[string]Account          `json:"accounts"`
	Teams           map[string]Team             `json:"teams"`
	Invitations     map[string]Invitation       `json:"invitations"`
	Registrations   map[string][]string         `json:"registrations,omitempty"` // user ID -> competition IDs
	JoinRequests    map[string]JoinRequest      `json:"joinRequests,omitempty"`
	NotificationsAt map[string]time.Time        `json:"notificationsSeenAt,omitempty"` // user ID -> last opened
}
type session struct {
	UserID  string
	Expires time.Time
}
type attempt struct {
	Count int
	Until time.Time
}
type Workspace struct {
	pool           *connPool // PostgreSQL mode when set; otherwise the development file store
	oauthOrigin    string
	oauthProviders map[string]oauthProvider
	oauthAttempts  map[string]oauthAttempt
	oauthHTTP      *http.Client
	requestLogs    requestLogStore
	mutex          sync.Mutex // per-process state: rate limits, OAuth attempts, file-store sessions
	dataMu         sync.Mutex // file-store transactions
	path           string
	data           workspaceData // file store only; empty in PostgreSQL mode
	sessions       map[string]session
	attempts       map[string]attempt
}

func openWorkspace(path string) (*Workspace, error) {
	workspace := &Workspace{path: path, data: workspaceData{Accounts: map[string]Account{}, Teams: map[string]Team{}, Invitations: map[string]Invitation{}}, sessions: map[string]session{}, attempts: map[string]attempt{}}
	data, err := os.ReadFile(path)
	if err == nil {
		err = json.Unmarshal(data, &workspace.data)
	}
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	if workspace.data.Accounts == nil || workspace.data.Teams == nil || workspace.data.Invitations == nil {
		return nil, errors.New("Invalid workspace data")
	}
	normalizeWorkspace(&workspace.data)
	workspace.configureOAuth()
	return workspace, nil
}
func newID() string {
	bytes := make([]byte, 24)
	if _, err := rand.Read(bytes); err != nil {
		panic(err)
	}
	return hex.EncodeToString(bytes)
}
func sessionKey(token string) string {
	digest := sha256.Sum256([]byte(token))
	return hex.EncodeToString(digest[:])
}
func contains(values []string, value string) bool {
	for _, item := range values {
		if item == value {
			return true
		}
	}
	return false
}
func fail(ctx *gin.Context, status int, message string) {
	ctx.AbortWithStatusJSON(status, gin.H{"error": message})
}

// commit applies a change to the file store and writes it atomically; on any error the
// in-memory state is restored. Callers hold dataMu (see withRepo).
func (workspace *Workspace) commit(change func() error) error {
	before, err := json.Marshal(workspace.data)
	if err != nil {
		return err
	}
	if err = change(); err == nil {
		var data []byte
		data, err = json.Marshal(workspace.data)
		if err == nil {
			err = os.MkdirAll(filepath.Dir(workspace.path), 0700)
		}
		if err == nil {
			err = os.WriteFile(workspace.path+".tmp", data, 0600)
		}
		if err == nil {
			err = os.Rename(workspace.path+".tmp", workspace.path)
		}
	}
	if err != nil {
		var api apiError
		if !errors.As(err, &api) {
			log.Printf("Workspace write failed: %v", err)
		}
		workspace.data = workspaceData{}
		_ = json.Unmarshal(before, &workspace.data)
		normalizeWorkspace(&workspace.data)
	}
	return err
}
func (workspace *Workspace) routes(api *gin.RouterGroup) {
	api.Use(workspace.captureRequest)
	api.GET("/auth/providers", workspace.oauthStatus)
	api.GET("/auth/oauth/:provider/start", workspace.loginLimit, workspace.oauthStart)
	api.GET("/auth/oauth/:provider/callback", workspace.loginLimit, workspace.oauthCallback)
	api.GET("/admin/logs", workspace.auth, workspace.requireAdmin, workspace.adminLogs)
	api.GET("/admin/reviews", workspace.auth, workspace.requireAdmin, workspace.listReviews)
	api.POST("/admin/reviews/:id", workspace.auth, workspace.requireAdmin, workspace.reviewDraft)
	api.POST("/drafts/:id/submit", workspace.auth, workspace.submitDraft)
	api.POST("/drafts/:id/sources", workspace.auth, workspace.uploadSources)
	api.GET("/drafts/:id/sources/:key", workspace.auth, workspace.readSource)
	api.GET("/competitions", workspace.publicCatalog)
	api.GET("/competitions/:id", workspace.publicCompetition)
	api.GET("/competitions/:id/sources/:key", workspace.publicSource)

	api.POST("/drafts/:id/ask", workspace.auth, workspace.askDraft)
	api.GET("/drafts", workspace.auth, workspace.listDrafts)
	api.POST("/drafts", workspace.auth, workspace.saveDraft)
	api.PATCH("/drafts/:id", workspace.auth, workspace.saveDraft)
	api.POST("/drafts/:id/poster", workspace.auth, workspace.uploadDraftPoster)
	api.GET("/drafts/:id/poster", workspace.auth, workspace.getDraftPoster)
	api.POST("/auth/register", workspace.loginLimit, workspace.register)
	api.POST("/auth/login", workspace.loginLimit, workspace.login)
	api.POST("/auth/logout", workspace.logout)
	api.GET("/auth/me", workspace.auth, workspace.me)
	api.PATCH("/profile/me", workspace.auth, workspace.updateProfile)
	api.POST("/bookmarks/:id", workspace.auth, workspace.bookmark)
	api.GET("/calendar", workspace.auth, workspace.getCalendar)
	api.POST("/calendar", workspace.auth, workspace.addToCalendar)
	api.DELETE("/calendar/:competitionId", workspace.auth, workspace.removeFromCalendar)
	api.GET("/calendar.ics", workspace.auth, workspace.calendarFile)
	api.GET("/workspace", workspace.auth, workspace.snapshot)
	api.POST("/teams", workspace.auth, workspace.createTeam)
	api.POST("/teams/:id/manage", workspace.auth, workspace.manageTeam)
	api.POST("/teams/:id/invitations", workspace.auth, workspace.invite)
	api.POST("/invitations/:id/respond", workspace.auth, workspace.respond)
	workspace.teamFindingRoutes(api)
	workspace.searchRoutes(api)
}

// loginLimit allows 20 sign-in requests per client address per minute, shared by all instances.
func (workspace *Workspace) loginLimit(ctx *gin.Context) {
	if workspace.hit(ctx.Request.Context(), "login:"+ctx.ClientIP(), time.Minute) > 20 {
		fail(ctx, 429, "Too many attempts. Try again in a minute.")
	}
}
func (workspace *Workspace) auth(ctx *gin.Context) {
	token, _ := ctx.Cookie("lombalomba_session")
	var userID string
	var ok bool
	if token != "" && !workspace.read(ctx, func(r Repo) (err error) {
		userID, ok, err = r.Session(sessionKey(token))
		return err
	}) {
		return
	}
	if !ok {
		fail(ctx, 401, "Please sign in.")
		return
	}
	ctx.Set("userID", userID)
}

// newSession stores a session inside the caller's transaction and returns its cookie token.
func newSession(r Repo, ctx *gin.Context, id string) (string, error) {
	old, _ := ctx.Cookie("lombalomba_session")
	token := newID()
	return token, r.SaveSession(sessionKey(token), session{id, time.Now().Add(24 * time.Hour)}, sessionKey(old))
}
func (workspace *Workspace) setCookie(ctx *gin.Context, token string, age int) {
	ctx.SetSameSite(http.SameSiteStrictMode)
	ctx.SetCookie("lombalomba_session", token, age, "/api", "", ctx.Request.TLS != nil || strings.HasPrefix(workspace.oauthOrigin, "https://"), true)
}
func (workspace *Workspace) register(ctx *gin.Context) {
	var input struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid registration")
		return
	}
	input.Email = strings.ToLower(strings.TrimSpace(input.Email))
	input.Name = strings.TrimSpace(input.Name)
	address, err := mail.ParseAddress(input.Email)
	if err != nil || address.Address != input.Email || len(input.Email) > 254 || len(input.Name) < 2 || len(input.Name) > 80 || len(input.Password) < 12 || len(input.Password) > 72 {
		fail(ctx, 400, "Use a valid email, name (2–80 characters), and password (12–72 bytes).")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		fail(ctx, 500, "Password could not be secured")
		return
	}
	id := newID()
	profile := Profile{ID: id, Name: input.Name, Email: input.Email, Avatar: strings.ToUpper(string([]rune(input.Name)[0])), Skills: []string{}, Interests: []string{}, SavedCompetitions: []string{}}
	var token string
	if !workspace.write(ctx, "Could not save account", func(r Repo) error {
		if _, exists, err := r.AccountByEmail(input.Email); err != nil {
			return err
		} else if exists {
			return reject(409, "Email is already registered")
		}
		if err := r.SaveAccount(Account{profile, string(hash)}); err != nil {
			return err
		}
		token, err = newSession(r, ctx, id)
		return err
	}) {
		return
	}
	workspace.setCookie(ctx, token, 86400)
	ctx.JSON(201, workspace.publicProfile(profile))
}
func (workspace *Workspace) login(ctx *gin.Context) {
	var input struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if ctx.ShouldBindJSON(&input) != nil || len(input.Password) > 72 {
		fail(ctx, 400, "Invalid login")
		return
	}
	var account Account
	var found bool
	if !workspace.read(ctx, func(r Repo) (err error) {
		account, found, err = r.AccountByEmail(strings.ToLower(strings.TrimSpace(input.Email)))
		return err
	}) {
		return
	}
	if !found || account.PasswordHash == "" || bcrypt.CompareHashAndPassword([]byte(account.PasswordHash), []byte(input.Password)) != nil {
		fail(ctx, 401, "Email or password is incorrect")
		return
	}
	var token string
	if !workspace.write(ctx, "Session could not be saved. Please retry signing in.", func(r Repo) (err error) {
		token, err = newSession(r, ctx, account.Profile.ID)
		return err
	}) {
		return
	}
	workspace.setCookie(ctx, token, 86400)
	ctx.JSON(200, workspace.publicProfile(account.Profile))
}
func (workspace *Workspace) logout(ctx *gin.Context) {
	token, _ := ctx.Cookie("lombalomba_session")
	if !workspace.write(ctx, "Logout could not be persisted. Please retry.", func(r Repo) error {
		return r.DeleteSession(sessionKey(token))
	}) {
		return
	}
	workspace.setCookie(ctx, "", -1)
	ctx.JSON(200, gin.H{"ok": true})
}
func (workspace *Workspace) me(ctx *gin.Context) {
	var account Account
	var found bool
	if !workspace.read(ctx, func(r Repo) (err error) {
		account, found, err = r.Account(ctx.GetString("userID"), false)
		return err
	}) {
		return
	}
	if !found {
		fail(ctx, 401, "Please sign in.")
		return
	}
	ctx.JSON(200, workspace.publicProfile(account.Profile))
}
func cleanTags(tags []string) ([]string, error) {
	if len(tags) > 20 {
		return nil, errors.New("Maximum 20 tags")
	}
	result := []string{}
	seen := map[string]bool{}
	for _, tag := range tags {
		tag = strings.TrimSpace(tag)
		if len(tag) > 60 {
			return nil, errors.New("Tags must be shorter than 60 characters")
		}
		// Case variants ("Go", "go") are one skill in the normalized skills table.
		if key := strings.ToLower(tag); tag != "" && !seen[key] {
			seen[key] = true
			result = append(result, tag)
		}
	}
	return result, nil
}
func (workspace *Workspace) updateProfile(ctx *gin.Context) {
	var input Profile
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid profile")
		return
	}
	input.Name = strings.TrimSpace(input.Name)
	input.University = strings.TrimSpace(input.University)
	if len(input.Name) < 2 || len(input.Name) > 80 || len(input.University) > 160 || len(input.Bio) > 1000 || len(input.Role) > 80 || len(input.Major) > 120 {
		fail(ctx, 400, "Check profile field lengths")
		return
	}
	var err error
	input.Skills, err = cleanTags(input.Skills)
	if err != nil {
		fail(ctx, 400, err.Error())
		return
	}
	input.Interests, err = cleanTags(input.Interests)
	if err != nil {
		fail(ctx, 400, err.Error())
		return
	}
	if input.Discoverable && (input.University == "" || len(input.Skills) == 0) {
		fail(ctx, 400, "Add university and skills before enabling discovery")
		return
	}
	id := ctx.GetString("userID")
	if !workspace.write(ctx, "Profile could not be saved", func(r Repo) error {
		account, found, err := r.Account(id, true)
		if err != nil {
			return err
		}
		if !found {
			return reject(401, "Please sign in.")
		}
		if !strings.EqualFold(input.University, account.Profile.University) {
			teams, err := r.TeamsOf(id)
			if err != nil {
				return err
			}
			for _, team := range teams {
				competition, _ := getCompetition(team.CompetitionID)
				if competition.UniversityPolicy == "same_university" {
					return reject(409, "University cannot change while in a same-university team")
				}
			}
		}
		input.IsAdmin = false
		input.ID = id
		input.Email = account.Profile.Email
		input.Avatar = strings.ToUpper(string([]rune(input.Name)[0]))
		input.SavedCompetitions = account.Profile.SavedCompetitions
		input.Portfolio = account.Profile.Portfolio // changed only through PUT /profile/me/portfolio
		account.Profile = input
		return r.SaveAccount(account)
	}) {
		return
	}
	ctx.JSON(200, workspace.publicProfile(input))
}
func (workspace *Workspace) bookmark(ctx *gin.Context) {
	if _, ok := workspace.lookupCompetition(ctx, ctx.Param("id")); !ok {
		if !ctx.IsAborted() {
			fail(ctx, 404, "Competition not found")
		}
		return
	}
	var input struct {
		Saved bool `json:"saved"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid bookmark")
		return
	}
	var account Account
	if !workspace.write(ctx, "Bookmark could not be saved", func(r Repo) error {
		var found bool
		var err error
		account, found, err = r.Account(ctx.GetString("userID"), true)
		if err != nil {
			return err
		}
		if !found {
			return reject(401, "Please sign in.")
		}
		saved := []string{}
		for _, value := range account.Profile.SavedCompetitions {
			if value != ctx.Param("id") {
				saved = append(saved, value)
			}
		}
		if input.Saved {
			saved = append(saved, ctx.Param("id"))
		}
		account.Profile.SavedCompetitions = saved
		return r.SaveAccount(account)
	}) {
		return
	}
	ctx.JSON(200, workspace.publicProfile(account.Profile))
}
func eligible(competition Competition, owner, candidate Profile) error {
	if competition.UniversityPolicy != "same_university" && competition.UniversityPolicy != "cross_university" {
		return errors.New("University rules are unconfirmed; invitations are blocked")
	}
	if owner.University == "" || candidate.University == "" {
		return errors.New("University is required")
	}
	if competition.UniversityPolicy == "same_university" && !strings.EqualFold(owner.University, candidate.University) {
		return errors.New("This competition requires the same university")
	}
	return nil
}
func (workspace *Workspace) createTeam(ctx *gin.Context) {
	var input struct {
		Name          string `json:"name"`
		CompetitionID string `json:"competitionId"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid team")
		return
	}
	input.Name = strings.TrimSpace(input.Name)
	competition, ok := workspace.lookupCompetition(ctx, input.CompetitionID)
	if ctx.IsAborted() {
		return
	}
	if !ok || len(input.Name) < 2 || len(input.Name) > 80 {
		fail(ctx, 400, "Select a competition and a team name (2–80 characters)")
		return
	}
	id := ctx.GetString("userID")
	team := Team{ID: newID(), Name: input.Name, CompetitionID: competition.ID, OwnerID: id, Members: []string{id}}
	if !workspace.write(ctx, "Team could not be saved", func(r Repo) error {
		account, _, err := r.Account(id, true)
		if err != nil {
			return err
		}
		if err := eligible(competition, account.Profile, account.Profile); err != nil {
			return reject(409, err.Error())
		}
		members, err := r.CompetitionMembers(competition.ID)
		if err != nil {
			return err
		}
		if members[id] {
			return reject(409, "You already belong to a team for this competition")
		}
		return r.SaveTeam(nil, team)
	}) {
		return
	}
	ctx.JSON(201, team)
}
func (workspace *Workspace) invite(ctx *gin.Context) {
	var input struct {
		RecipientID string `json:"recipientId"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Select a recipient")
		return
	}
	var invitation Invitation
	created := false
	if !workspace.write(ctx, "Invitation could not be saved", func(r Repo) error {
		team, ok, err := r.Team(ctx.Param("id"), true)
		if err != nil {
			return err
		}
		if !ok || team.OwnerID != ctx.GetString("userID") {
			return reject(403, "Only the team owner can invite")
		}
		candidate, ok, err := r.Account(input.RecipientID, false)
		if err != nil {
			return err
		}
		if !ok || !candidate.Profile.Discoverable || !candidate.Profile.Available {
			return reject(409, "Candidate is not available for discovery")
		}
		competition, _ := getCompetition(team.CompetitionID)
		if err := checkJoin(r, competition, team, candidate.Profile); err != nil {
			return err
		}
		if existing, found, err := r.PendingInvitation(team.ID, input.RecipientID); err != nil {
			return err
		} else if found {
			invitation = existing
			return nil
		}
		invitation = Invitation{ID: newID(), TeamID: team.ID, RecipientID: input.RecipientID, Status: "pending", CreatedAt: time.Now().UTC()}
		created = true
		return r.SaveInvitation(invitation, team.OwnerID)
	}) {
		return
	}
	if created {
		ctx.JSON(201, invitation)
	} else {
		ctx.JSON(200, invitation)
	}
}

// checkJoin is the Go side of the hard constraints; the database re-checks the same rules.
func checkJoin(r Repo, competition Competition, team Team, candidate Profile) error {
	if len(team.Members) >= competition.TeamMax {
		return reject(409, "Team is full")
	}
	if contains(team.Members, candidate.ID) {
		return reject(409, "Already a member")
	}
	members, err := r.CompetitionMembers(team.CompetitionID)
	if err != nil {
		return err
	}
	if members[candidate.ID] {
		return reject(409, "Already in another team for this competition")
	}
	for _, member := range team.Members {
		account, _, err := r.Account(member, false)
		if err != nil {
			return err
		}
		if err := eligible(competition, account.Profile, candidate); err != nil {
			return reject(409, err.Error())
		}
	}
	return nil
}
func (workspace *Workspace) respond(ctx *gin.Context) {
	var input struct {
		Status string `json:"status"`
	}
	if ctx.ShouldBindJSON(&input) != nil || (input.Status != "accepted" && input.Status != "declined" && input.Status != "cancelled") {
		fail(ctx, 400, "Choose accepted, declined, or cancelled")
		return
	}
	var invitation Invitation
	if !workspace.write(ctx, "Response could not be saved", func(r Repo) error {
		var ok bool
		var err error
		// Lock order everywhere: invitation, then team.
		invitation, ok, err = r.Invitation(ctx.Param("id"), true)
		if err != nil {
			return err
		}
		team, teamFound, err := r.Team(invitation.TeamID, true)
		if err != nil {
			return err
		}
		id := ctx.GetString("userID")
		if !ok || !teamFound || (input.Status == "cancelled" && team.OwnerID != id) || (input.Status != "cancelled" && invitation.RecipientID != id) {
			return reject(403, "Not your invitation")
		}
		if invitation.Status == input.Status {
			return nil
		}
		if invitation.Status != "pending" {
			return reject(409, "Invitation already resolved")
		}
		if input.Status == "accepted" {
			competition, _ := getCompetition(team.CompetitionID)
			account, _, err := r.Account(id, false)
			if err != nil {
				return err
			}
			if err := checkJoin(r, competition, team, account.Profile); err != nil {
				return err
			}
			before := team
			team.Members = append(append([]string{}, team.Members...), id)
			if err := r.SaveTeam(&before, team); err != nil {
				return err
			}
		}
		invitation.Status = input.Status
		now := time.Now().UTC()
		invitation.RespondedAt = &now
		return r.SaveInvitation(invitation, team.OwnerID)
	}) {
		return
	}
	ctx.JSON(200, invitation)
}
func publicProfile(profile Profile) gin.H {
	return gin.H{"id": profile.ID, "name": profile.Name, "university": profile.University, "major": profile.Major, "role": profile.Role, "skills": nonNil(profile.Skills), "available": profile.Available}
}

func (workspace *Workspace) manageTeam(ctx *gin.Context) {
	var input struct {
		Action       string   `json:"action"`
		Name         string   `json:"name"`
		MemberID     string   `json:"memberId"`
		ChatLink     string   `json:"chatLink"`
		Pitch        string   `json:"pitch"`
		Recruiting   bool     `json:"recruiting"`
		NeededSkills []string `json:"neededSkills"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid team action")
		return
	}
	if !workspace.write(ctx, "Group could not be updated", func(r Repo) error {
		team, ok, err := r.Team(ctx.Param("id"), true)
		if err != nil {
			return err
		}
		userID := ctx.GetString("userID")
		if !ok || !contains(team.Members, userID) {
			return reject(403, "Only team members can access this group")
		}
		before := team
		before.Members = append([]string{}, team.Members...)
		switch input.Action {
		case "rename":
			input.Name = strings.TrimSpace(input.Name)
			if team.OwnerID != userID {
				return reject(403, "Only the owner can rename the group")
			}
			if len(input.Name) < 2 || len(input.Name) > 80 {
				return reject(400, "Group name must be 2–80 characters")
			}
			team.Name = input.Name
		case "settings":
			if team.OwnerID != userID {
				return reject(403, "Only the owner can change team settings")
			}
			if err := updateTeamSettings(&team, input.ChatLink, input.Pitch, input.Recruiting, input.NeededSkills); err != nil {
				return err
			}
		case "transfer":
			if team.OwnerID != userID || input.MemberID == userID || !contains(team.Members, input.MemberID) {
				return reject(403, "Choose another existing member as owner")
			}
			team.OwnerID = input.MemberID
		case "leave", "remove":
			target := userID
			if input.Action == "remove" {
				if team.OwnerID != userID || input.MemberID == userID || !contains(team.Members, input.MemberID) {
					return reject(403, "Only the owner can remove another member")
				}
				target = input.MemberID
			}
			if target == team.OwnerID && len(team.Members) > 1 {
				return reject(409, "Transfer ownership to another member before leaving")
			}
			members := []string{}
			for _, member := range team.Members {
				if member != target {
					members = append(members, member)
				}
			}
			team.Members = members
		default:
			return reject(400, "Unsupported team action")
		}
		if len(team.Members) == 0 {
			return r.DeleteTeam(team.ID)
		}
		return r.SaveTeam(&before, team)
	}) {
		return
	}
	ctx.JSON(200, gin.H{"ok": true})
}
func (workspace *Workspace) snapshot(ctx *gin.Context) {
	id := ctx.GetString("userID")
	teams := []gin.H{}
	invitations := []gin.H{}
	joinRequests := []gin.H{}
	if !workspace.read(ctx, func(r Repo) error {
		names := map[string]Profile{}
		profileOf := func(user string) (Profile, error) {
			if profile, ok := names[user]; ok {
				return profile, nil
			}
			account, _, err := r.Account(user, false)
			names[user] = account.Profile
			return account.Profile, err
		}
		mine, err := r.TeamsOf(id)
		if err != nil {
			return err
		}
		for _, team := range mine {
			members := []gin.H{}
			for _, member := range team.Members {
				profile, err := profileOf(member)
				if err != nil {
					return err
				}
				members = append(members, publicProfile(profile))
			}
			competition, _ := getCompetition(team.CompetitionID)
			teams = append(teams, gin.H{"id": team.ID, "name": team.Name, "competitionId": team.CompetitionID, "competitionTitle": competition.Title, "ownerId": team.OwnerID, "members": members, "capacity": competition.TeamMax, "minimum": competition.TeamMin,
				"chatLink": team.ChatLink, "recruiting": team.Recruiting, "neededSkills": nonNil(team.NeededSkills), "pitch": team.Pitch})
		}
		involved, err := r.InvitationsInvolving(id)
		if err != nil {
			return err
		}
		for _, invitation := range involved {
			team, _, err := r.Team(invitation.TeamID, false)
			if err != nil {
				return err
			}
			recipient, err := profileOf(invitation.RecipientID)
			if err != nil {
				return err
			}
			owner, err := profileOf(team.OwnerID)
			if err != nil {
				return err
			}
			competition, _ := getCompetition(team.CompetitionID)
			invitations = append(invitations, gin.H{"id": invitation.ID, "teamId": team.ID, "teamName": team.Name, "competitionTitle": competition.Title, "recipientId": invitation.RecipientID, "recipientName": recipient.Name, "fromUser": owner.Name, "status": invitation.Status, "createdAt": invitation.CreatedAt})
		}
		requests, err := r.JoinRequestsInvolving(id)
		if err != nil {
			return err
		}
		for _, request := range requests {
			team, found, err := r.Team(request.TeamID, false)
			if err != nil {
				return err
			}
			if !found {
				continue
			}
			requester, err := profileOf(request.UserID)
			if err != nil {
				return err
			}
			competition, _ := getCompetition(team.CompetitionID)
			joinRequests = append(joinRequests, gin.H{"id": request.ID, "teamId": team.ID, "teamName": team.Name, "competitionId": team.CompetitionID, "competitionTitle": competition.Title,
				"userId": request.UserID, "userName": requester.Name, "userUniversity": requester.University, "userSkills": nonNil(requester.Skills),
				"message": request.Message, "status": request.Status, "createdAt": request.CreatedAt})
		}
		return nil
	}) {
		return
	}
	sort.Slice(teams, func(left, right int) bool { return teams[left]["id"].(string) < teams[right]["id"].(string) })
	sort.Slice(invitations, func(left, right int) bool {
		return invitations[left]["createdAt"].(time.Time).After(invitations[right]["createdAt"].(time.Time))
	})
	sort.Slice(joinRequests, func(left, right int) bool {
		return joinRequests[left]["createdAt"].(time.Time).After(joinRequests[right]["createdAt"].(time.Time))
	})
	ctx.JSON(200, gin.H{"teams": teams, "invitations": invitations, "joinRequests": joinRequests})
}
func (workspace *Workspace) matches(ctx *gin.Context) {
	competition, ok := workspace.lookupCompetition(ctx, ctx.Param("id"))
	if ctx.IsAborted() {
		return
	}
	if !ok {
		fail(ctx, 404, "Competition not found")
		return
	}
	preference := ctx.DefaultQuery("university", "all")
	if preference != "same" && preference != "cross" && preference != "all" {
		fail(ctx, 400, "Invalid university filter")
		return
	}
	results := []gin.H{}
	if !workspace.read(ctx, func(r Repo) error {
		account, _, err := r.Account(ctx.GetString("userID"), false)
		if err != nil {
			return err
		}
		owner := account.Profile
		candidates, err := r.DiscoverableAccounts()
		if err != nil {
			return err
		}
		joined, err := r.CompetitionMembers(competition.ID)
		if err != nil {
			return err
		}
		// Score against the user's own team for this competition: the skills it asked for
		// and the skills its members already cover. Without a team, the user's own skills count as covered.
		needed, covered := []string{}, append([]string{}, owner.Skills...)
		teams, err := r.TeamsOf(owner.ID)
		if err != nil {
			return err
		}
		for _, team := range teams {
			if team.CompetitionID != competition.ID {
				continue
			}
			needed = team.NeededSkills
			covered = []string{}
			for _, member := range team.Members {
				memberAccount, _, err := r.Account(member, false)
				if err != nil {
					return err
				}
				covered = append(covered, memberAccount.Profile.Skills...)
			}
		}
		for _, candidateAccount := range candidates {
			candidate := candidateAccount.Profile
			if candidate.ID == owner.ID || !candidate.Discoverable || !candidate.Available || eligible(competition, owner, candidate) != nil || joined[candidate.ID] {
				continue
			}
			same := strings.EqualFold(owner.University, candidate.University)
			if (preference == "same" && !same) || (preference == "cross" && same) {
				continue
			}
			profile := publicProfile(candidate)
			profile["sameUniversity"] = same
			fit := scoreCandidate(candidate, needed, covered, competition.Themes)
			profile["score"] = fit.Score
			profile["reasons"] = fit.Reasons
			profile["matchedSkills"] = fit.Matched
			profile["rationale"] = strings.Join(fit.Reasons, " · ")
			results = append(results, profile)
		}
		return nil
	}) {
		return
	}
	sort.SliceStable(results, func(left, right int) bool {
		if results[left]["score"].(int) != results[right]["score"].(int) {
			return results[left]["score"].(int) > results[right]["score"].(int)
		}
		return results[left]["name"].(string) < results[right]["name"].(string)
	})
	ctx.JSON(200, results)
}
