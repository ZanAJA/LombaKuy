package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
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
}
type Invitation struct {
	ID          string    `json:"id"`
	TeamID      string    `json:"teamId"`
	RecipientID string    `json:"recipientId"`
	Status      string    `json:"status"`
	CreatedAt   time.Time `json:"createdAt"`
}
type workspaceData struct {
	Published       map[string]CompetitionDraft `json:"published"`
	OAuthIdentities map[string]string           `json:"oauthIdentities,omitempty"`
	Drafts          map[string]CompetitionDraft `json:"drafts"`
	Accounts        map[string]Account          `json:"accounts"`
	Teams           map[string]Team             `json:"teams"`
	Invitations     map[string]Invitation       `json:"invitations"`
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
	db             *pgx.Conn
	oauthOrigin    string
	oauthProviders map[string]oauthProvider
	oauthAttempts  map[string]oauthAttempt
	oauthHTTP      *http.Client
	requestLogs    requestLogStore
	mutex          sync.Mutex
	path           string
	data           workspaceData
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
	if workspace.data.Drafts == nil {
		workspace.data.Drafts = map[string]CompetitionDraft{}
	}
	if workspace.data.OAuthIdentities == nil {
		workspace.data.OAuthIdentities = map[string]string{}
	}
	if workspace.data.Published == nil {
		workspace.data.Published = map[string]CompetitionDraft{}
	}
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
func (workspace *Workspace) commit(change func() error) error {
	before, err := json.Marshal(workspace.data)
	if err != nil {
		return err
	}
	if err = change(); err == nil {
		var data []byte
		data, err = json.Marshal(workspace.data)
		if err == nil && workspace.db != nil {
			previous := workspaceData{}
			if err = json.Unmarshal(before, &previous); err == nil {
				err = workspace.savePostgres(previous, workspace.data)
			}
		} else if err == nil {
			err = os.MkdirAll(filepath.Dir(workspace.path), 0700)
		}
		if err == nil && workspace.db == nil {
			err = os.WriteFile(workspace.path+".tmp", data, 0600)
		}
		if err == nil && workspace.db == nil {
			err = os.Rename(workspace.path+".tmp", workspace.path)
		}
	}
	if err != nil {
		log.Printf("Workspace write failed: %v", err)
		workspace.data = workspaceData{}
		_ = json.Unmarshal(before, &workspace.data)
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
	api.GET("/workspace", workspace.auth, workspace.snapshot)
	api.POST("/teams", workspace.auth, workspace.createTeam)
	api.POST("/teams/:id/manage", workspace.auth, workspace.manageTeam)
	api.POST("/teams/:id/invitations", workspace.auth, workspace.invite)
	api.POST("/invitations/:id/respond", workspace.auth, workspace.respond)
}
func (workspace *Workspace) loginLimit(ctx *gin.Context) {
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	key := ctx.ClientIP()
	now := time.Now()
	for address, value := range workspace.attempts {
		if now.After(value.Until) {
			delete(workspace.attempts, address)
		}
	}
	value := workspace.attempts[key]
	if value.Until.IsZero() {
		value.Until = now.Add(time.Minute)
	}
	value.Count++
	workspace.attempts[key] = value
	if value.Count > 20 {
		fail(ctx, 429, "Too many attempts. Try again in a minute.")
	}
}
func (workspace *Workspace) auth(ctx *gin.Context) {
	token, _ := ctx.Cookie("lombalomba_session")
	workspace.mutex.Lock()
	current, ok := workspace.sessions[sessionKey(token)]
	if ok && time.Now().After(current.Expires) {
		delete(workspace.sessions, sessionKey(token))
		ok = false
	}
	workspace.mutex.Unlock()
	if !ok {
		fail(ctx, 401, "Please sign in.")
		return
	}
	ctx.Set("userID", current.UserID)
}
func (workspace *Workspace) setSession(ctx *gin.Context, id string) bool {
	old, _ := ctx.Cookie("lombalomba_session")
	token := newID()
	key := sessionKey(token)
	current := session{id, time.Now().Add(24 * time.Hour)}
	if err := workspace.persistSession(key, current, sessionKey(old)); err != nil {
		fail(ctx, 503, "Session could not be saved. Please retry signing in.")
		return false
	}
	delete(workspace.sessions, sessionKey(old))
	workspace.sessions[key] = current
	ctx.SetSameSite(http.SameSiteStrictMode)
	ctx.SetCookie("lombalomba_session", token, 86400, "/api", "", ctx.Request.TLS != nil || strings.HasPrefix(workspace.oauthOrigin, "https://"), true)
	return true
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
		fail(ctx, 400, "Use a valid email, name (2â€“80 characters), and password (12â€“72 bytes).")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		fail(ctx, 500, "Password could not be secured")
		return
	}
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	for _, account := range workspace.data.Accounts {
		if account.Profile.Email == input.Email {
			fail(ctx, 409, "Email is already registered")
			return
		}
	}
	id := newID()
	profile := Profile{ID: id, Name: input.Name, Email: input.Email, Avatar: strings.ToUpper(string([]rune(input.Name)[0])), Skills: []string{}, Interests: []string{}, SavedCompetitions: []string{}}
	if err := workspace.commit(func() error { workspace.data.Accounts[id] = Account{profile, string(hash)}; return nil }); err != nil {
		fail(ctx, 500, "Could not save account")
		return
	}
	if !workspace.setSession(ctx, id) {
		return
	}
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
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	for _, account := range workspace.data.Accounts {
		if account.Profile.Email == strings.ToLower(strings.TrimSpace(input.Email)) && bcrypt.CompareHashAndPassword([]byte(account.PasswordHash), []byte(input.Password)) == nil {
			if !workspace.setSession(ctx, account.Profile.ID) {
				return
			}
			ctx.JSON(200, workspace.publicProfile(account.Profile))
			return
		}
	}
	fail(ctx, 401, "Email or password is incorrect")
}
func (workspace *Workspace) logout(ctx *gin.Context) {
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	token, _ := ctx.Cookie("lombalomba_session")
	if err := workspace.deleteSession(sessionKey(token)); err != nil {
		fail(ctx, 503, "Logout could not be persisted. Please retry.")
		return
	}
	delete(workspace.sessions, sessionKey(token))
	ctx.SetSameSite(http.SameSiteStrictMode)
	ctx.SetCookie("lombalomba_session", "", -1, "/api", "", ctx.Request.TLS != nil || strings.HasPrefix(workspace.oauthOrigin, "https://"), true)
	ctx.JSON(200, gin.H{"ok": true})
}
func (workspace *Workspace) me(ctx *gin.Context) {
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	ctx.JSON(200, workspace.publicProfile(workspace.data.Accounts[ctx.GetString("userID")].Profile))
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
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	id := ctx.GetString("userID")
	account := workspace.data.Accounts[id]
	if !strings.EqualFold(input.University, account.Profile.University) {
		for _, team := range workspace.data.Teams {
			competition, _ := getCompetition(team.CompetitionID)
			if contains(team.Members, id) && competition.UniversityPolicy == "same_university" {
				fail(ctx, 409, "University cannot change while in a same-university team")
				return
			}
		}
	}
	input.IsAdmin = false
	input.ID = id
	input.Email = account.Profile.Email
	input.Avatar = strings.ToUpper(string([]rune(input.Name)[0]))
	input.SavedCompetitions = account.Profile.SavedCompetitions
	account.Profile = input
	if workspace.commit(func() error { workspace.data.Accounts[id] = account; return nil }) != nil {
		fail(ctx, 500, "Profile could not be saved")
		return
	}
	ctx.JSON(200, workspace.publicProfile(input))
}
func (workspace *Workspace) bookmark(ctx *gin.Context) {
	if _, ok := workspace.lookupCompetition(ctx.Param("id")); !ok {
		fail(ctx, 404, "Competition not found")
		return
	}
	var input struct {
		Saved bool `json:"saved"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid bookmark")
		return
	}
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	id := ctx.GetString("userID")
	account := workspace.data.Accounts[id]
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
	if workspace.commit(func() error { workspace.data.Accounts[id] = account; return nil }) != nil {
		fail(ctx, 500, "Bookmark could not be saved")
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
	competition, ok := workspace.lookupCompetition(input.CompetitionID)
	if !ok || len(input.Name) < 2 || len(input.Name) > 80 {
		fail(ctx, 400, "Select a competition and a team name (2â€“80 characters)")
		return
	}
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	id := ctx.GetString("userID")
	profile := workspace.data.Accounts[id].Profile
	if err := eligible(competition, profile, profile); err != nil {
		fail(ctx, 409, err.Error())
		return
	}
	for _, team := range workspace.data.Teams {
		if team.CompetitionID == competition.ID && contains(team.Members, id) {
			fail(ctx, 409, "You already belong to a team for this competition")
			return
		}
	}
	team := Team{newID(), input.Name, competition.ID, id, []string{id}}
	if workspace.commit(func() error { workspace.data.Teams[team.ID] = team; return nil }) != nil {
		fail(ctx, 500, "Team could not be saved")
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
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	team, ok := workspace.data.Teams[ctx.Param("id")]
	if !ok || team.OwnerID != ctx.GetString("userID") {
		fail(ctx, 403, "Only the team owner can invite")
		return
	}
	candidate, ok := workspace.data.Accounts[input.RecipientID]
	if !ok || !candidate.Profile.Discoverable || !candidate.Profile.Available {
		fail(ctx, 409, "Candidate is not available for discovery")
		return
	}
	competition, _ := getCompetition(team.CompetitionID)
	if err := workspace.checkJoin(competition, team, candidate.Profile); err != nil {
		fail(ctx, 409, err.Error())
		return
	}
	for _, invitation := range workspace.data.Invitations {
		if invitation.TeamID == team.ID && invitation.RecipientID == input.RecipientID && invitation.Status == "pending" {
			ctx.JSON(200, invitation)
			return
		}
	}
	invitation := Invitation{newID(), team.ID, input.RecipientID, "pending", time.Now().UTC()}
	if workspace.commit(func() error { workspace.data.Invitations[invitation.ID] = invitation; return nil }) != nil {
		fail(ctx, 500, "Invitation could not be saved")
		return
	}
	ctx.JSON(201, invitation)
}
func (workspace *Workspace) checkJoin(competition Competition, team Team, candidate Profile) error {
	if len(team.Members) >= competition.TeamMax {
		return errors.New("Team is full")
	}
	if contains(team.Members, candidate.ID) {
		return errors.New("Already a member")
	}
	for _, other := range workspace.data.Teams {
		if other.CompetitionID == team.CompetitionID && contains(other.Members, candidate.ID) {
			return errors.New("Already in another team for this competition")
		}
	}
	for _, member := range team.Members {
		if err := eligible(competition, workspace.data.Accounts[member].Profile, candidate); err != nil {
			return err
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
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	invitation, ok := workspace.data.Invitations[ctx.Param("id")]
	team := workspace.data.Teams[invitation.TeamID]
	id := ctx.GetString("userID")
	if !ok || (input.Status == "cancelled" && team.OwnerID != id) || (input.Status != "cancelled" && invitation.RecipientID != id) {
		fail(ctx, 403, "Not your invitation")
		return
	}
	if invitation.Status == input.Status {
		ctx.JSON(200, invitation)
		return
	}
	if invitation.Status != "pending" {
		fail(ctx, 409, "Invitation already resolved")
		return
	}
	if input.Status == "accepted" {
		competition, _ := getCompetition(team.CompetitionID)
		if err := workspace.checkJoin(competition, team, workspace.data.Accounts[id].Profile); err != nil {
			fail(ctx, 409, err.Error())
			return
		}
		team.Members = append(append([]string{}, team.Members...), id)
	}
	invitation.Status = input.Status
	if workspace.commit(func() error {
		workspace.data.Teams[team.ID] = team
		workspace.data.Invitations[invitation.ID] = invitation
		return nil
	}) != nil {
		fail(ctx, 500, "Response could not be saved")
		return
	}
	ctx.JSON(200, invitation)
}
func publicProfile(profile Profile) gin.H {
	return gin.H{"id": profile.ID, "name": profile.Name, "university": profile.University, "role": profile.Role, "skills": profile.Skills, "available": profile.Available}
}

func (workspace *Workspace) manageTeam(ctx *gin.Context) {
	var input struct {
		Action   string `json:"action"`
		Name     string `json:"name"`
		MemberID string `json:"memberId"`
	}
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid team action")
		return
	}
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	team, ok := workspace.data.Teams[ctx.Param("id")]
	userID := ctx.GetString("userID")
	if !ok || !contains(team.Members, userID) {
		fail(ctx, 403, "Only team members can access this group")
		return
	}
	switch input.Action {
	case "rename":
		input.Name = strings.TrimSpace(input.Name)
		if team.OwnerID != userID {
			fail(ctx, 403, "Only the owner can rename the group")
			return
		}
		if len(input.Name) < 2 || len(input.Name) > 80 {
			fail(ctx, 400, "Group name must be 2â€“80 characters")
			return
		}
		team.Name = input.Name
	case "transfer":
		if team.OwnerID != userID || input.MemberID == userID || !contains(team.Members, input.MemberID) {
			fail(ctx, 403, "Choose another existing member as owner")
			return
		}
		team.OwnerID = input.MemberID
	case "leave", "remove":
		target := userID
		if input.Action == "remove" {
			if team.OwnerID != userID || input.MemberID == userID || !contains(team.Members, input.MemberID) {
				fail(ctx, 403, "Only the owner can remove another member")
				return
			}
			target = input.MemberID
		}
		if target == team.OwnerID && len(team.Members) > 1 {
			fail(ctx, 409, "Transfer ownership to another member before leaving")
			return
		}
		members := []string{}
		for _, member := range team.Members {
			if member != target {
				members = append(members, member)
			}
		}
		team.Members = members
	default:
		fail(ctx, 400, "Unsupported team action")
		return
	}
	if err := workspace.commit(func() error {
		if len(team.Members) == 0 {
			delete(workspace.data.Teams, team.ID)
			for id, invitation := range workspace.data.Invitations {
				if invitation.TeamID == team.ID {
					delete(workspace.data.Invitations, id)
				}
			}
		} else {
			workspace.data.Teams[team.ID] = team
		}
		return nil
	}); err != nil {
		fail(ctx, 500, "Group could not be updated")
		return
	}
	ctx.JSON(200, gin.H{"ok": true})
}
func (workspace *Workspace) snapshot(ctx *gin.Context) {
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	id := ctx.GetString("userID")
	teams := []gin.H{}
	invitations := []gin.H{}
	for _, team := range workspace.data.Teams {
		if !contains(team.Members, id) {
			continue
		}
		members := []gin.H{}
		for _, member := range team.Members {
			members = append(members, publicProfile(workspace.data.Accounts[member].Profile))
		}
		competition, _ := getCompetition(team.CompetitionID)
		teams = append(teams, gin.H{"id": team.ID, "name": team.Name, "competitionId": team.CompetitionID, "competitionTitle": competition.Title, "ownerId": team.OwnerID, "members": members, "capacity": competition.TeamMax, "minimum": competition.TeamMin})
	}
	for _, invitation := range workspace.data.Invitations {
		team := workspace.data.Teams[invitation.TeamID]
		if invitation.RecipientID != id && team.OwnerID != id {
			continue
		}
		competition, _ := getCompetition(team.CompetitionID)
		invitations = append(invitations, gin.H{"id": invitation.ID, "teamId": team.ID, "teamName": team.Name, "competitionTitle": competition.Title, "recipientId": invitation.RecipientID, "recipientName": workspace.data.Accounts[invitation.RecipientID].Profile.Name, "fromUser": workspace.data.Accounts[team.OwnerID].Profile.Name, "status": invitation.Status, "createdAt": invitation.CreatedAt})
	}
	sort.Slice(teams, func(left, right int) bool { return teams[left]["id"].(string) < teams[right]["id"].(string) })
	sort.Slice(invitations, func(left, right int) bool {
		return invitations[left]["createdAt"].(time.Time).After(invitations[right]["createdAt"].(time.Time))
	})
	ctx.JSON(200, gin.H{"teams": teams, "invitations": invitations})
}
func (workspace *Workspace) matches(ctx *gin.Context) {
	competition, ok := workspace.lookupCompetition(ctx.Param("id"))
	if !ok {
		fail(ctx, 404, "Competition not found")
		return
	}
	preference := ctx.DefaultQuery("university", "all")
	if preference != "same" && preference != "cross" && preference != "all" {
		fail(ctx, 400, "Invalid university filter")
		return
	}
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	owner := workspace.data.Accounts[ctx.GetString("userID")].Profile
	results := []gin.H{}
	for _, account := range workspace.data.Accounts {
		candidate := account.Profile
		if candidate.ID == owner.ID || !candidate.Discoverable || !candidate.Available || eligible(competition, owner, candidate) != nil {
			continue
		}
		same := strings.EqualFold(owner.University, candidate.University)
		if (preference == "same" && !same) || (preference == "cross" && same) {
			continue
		}
		alreadyJoined := false
		for _, team := range workspace.data.Teams {
			if team.CompetitionID == competition.ID && contains(team.Members, candidate.ID) {
				alreadyJoined = true
			}
		}
		if alreadyJoined {
			continue
		}
		profile := publicProfile(candidate)
		profile["sameUniversity"] = same
		profile["rationale"] = "Available, opted in, and university policy permits this match. University is self-reported. No compatibility score is claimed."
		results = append(results, profile)
	}
	sort.Slice(results, func(left, right int) bool { return results[left]["name"].(string) < results[right]["name"].(string) })
	ctx.JSON(200, results)
}
