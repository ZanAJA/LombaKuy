package main

import (
	"bytes"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

type testClient struct {
	router *gin.Engine
	cookie *http.Cookie
}

func (client *testClient) request(method, path string, body any) *httptest.ResponseRecorder {
	data, _ := json.Marshal(body)
	request := httptest.NewRequest(method, path, bytes.NewReader(data))
	request.Header.Set("Content-Type", "application/json")
	if client.cookie != nil {
		request.AddCookie(client.cookie)
	}
	response := httptest.NewRecorder()
	client.router.ServeHTTP(response, request)
	for _, cookie := range response.Result().Cookies() {
		client.cookie = cookie
	}
	return response
}
func requireStatus(test *testing.T, response *httptest.ResponseRecorder, status int) {
	test.Helper()
	if response.Code != status {
		test.Fatalf("status %d, want %d: %s", response.Code, status, response.Body.String())
	}
}
func setupWorkspace(test *testing.T) (*Workspace, *gin.Engine) {
	test.Helper()
	gin.SetMode(gin.TestMode)
	competitions = []Competition{{ID: "cross", Title: "Cross demo", TeamMin: 2, TeamMax: 2, UniversityPolicy: "cross_university"}, {ID: "same", Title: "Same demo", TeamMin: 2, TeamMax: 3, UniversityPolicy: "same_university"}, {ID: "unknown", Title: "Unknown", TeamMin: 2, TeamMax: 4, UniversityPolicy: "unknown"}}
	workspace, err := openWorkspace(filepath.Join(test.TempDir(), "workspace.json"))
	if err != nil {
		test.Fatal(err)
	}
	router := gin.New()
	api := router.Group("/api")
	workspace.routes(api)
	api.GET("/competitions/:id/matches", workspace.auth, workspace.matches)
	return workspace, router
}
func registerClient(test *testing.T, router *gin.Engine, name, university string, discoverable bool) (*testClient, Profile) {
	test.Helper()
	client := &testClient{router: router}
	response := client.request("POST", "/api/auth/register", gin.H{"name": name, "email": name + "@example.test", "password": "test-only-long-password"})
	requireStatus(test, response, 201)
	var profile Profile
	if err := json.Unmarshal(response.Body.Bytes(), &profile); err != nil {
		test.Fatal(err)
	}
	if profile.Discoverable {
		test.Fatal("discovery must default off")
	}
	if !client.cookie.HttpOnly || client.cookie.SameSite != http.SameSiteStrictMode {
		test.Fatal("session cookie is not protected")
	}
	profile.University = university
	profile.Skills = []string{"Go", "React"}
	profile.Available = true
	profile.Discoverable = discoverable
	requireStatus(test, client.request("PATCH", "/api/profile/me", profile), 200)
	return client, profile
}
func createTestTeam(test *testing.T, client *testClient, competition string) Team {
	test.Helper()
	response := client.request("POST", "/api/teams", gin.H{"name": "Test group", "competitionId": competition})
	requireStatus(test, response, 201)
	var team Team
	_ = json.Unmarshal(response.Body.Bytes(), &team)
	return team
}
func sendTestInvite(test *testing.T, client *testClient, team Team, recipient Profile) Invitation {
	test.Helper()
	response := client.request("POST", "/api/teams/"+team.ID+"/invitations", gin.H{"recipientId": recipient.ID})
	requireStatus(test, response, 201)
	var invitation Invitation
	_ = json.Unmarshal(response.Body.Bytes(), &invitation)
	return invitation
}
func TestProfilePersistencePrivacyAndAuthentication(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, profile := registerClient(test, router, "Owner", "Campus A", false)
	profile.Bio = "Building useful tools"
	profile.ID = "forged"
	profile.Email = "forged@example.test"
	response := owner.request("PATCH", "/api/profile/me", profile)
	requireStatus(test, response, 200)
	if strings.Contains(response.Body.String(), "forged") {
		test.Fatal("client changed server-owned identity")
	}
	requireStatus(test, owner.request("POST", "/api/bookmarks/cross", gin.H{"saved": true}), 200)
	reopened, err := openWorkspace(workspace.path)
	if err != nil {
		test.Fatal(err)
	}
	for _, account := range reopened.data.Accounts {
		if account.Profile.Bio != "Building useful tools" || !contains(account.Profile.SavedCompetitions, "cross") {
			test.Fatal("data did not persist")
		}
		if account.PasswordHash == "test-only-long-password" {
			test.Fatal("plaintext password")
		}
	}
	requireStatus(test, owner.request("POST", "/api/auth/logout", nil), 200)
	requireStatus(test, owner.request("GET", "/api/auth/me", nil), 401)
	requireStatus(test, owner.request("POST", "/api/auth/login", gin.H{"email": "Owner@example.test", "password": "wrong"}), 401)
	requireStatus(test, owner.request("POST", "/api/auth/login", gin.H{"email": "Owner@example.test", "password": "test-only-long-password"}), 200)
}
func TestInviteAcceptanceCreatesSharedGroupAndIsIdempotent(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "Owner", "Campus A", true)
	recipient, profile := registerClient(test, router, "Recipient", "Campus B", true)
	team := createTestTeam(test, owner, "cross")
	invitation := sendTestInvite(test, owner, team, profile)
	requireStatus(test, owner.request("POST", "/api/teams/"+team.ID+"/invitations", gin.H{"recipientId": profile.ID}), 200)
	requireStatus(test, owner.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 403)
	for count := 0; count < 2; count++ {
		requireStatus(test, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 200)
	}
	if len(workspace.data.Teams[team.ID].Members) != 2 {
		test.Fatal("acceptance did not add exactly one member")
	}
	response := recipient.request("GET", "/api/workspace", nil)
	requireStatus(test, response, 200)
	if !strings.Contains(response.Body.String(), team.ID) || strings.Contains(response.Body.String(), "@example.test") || strings.Contains(response.Body.String(), "passwordHash") {
		test.Fatal("missing group or private data leaked")
	}
	reopened, err := openWorkspace(workspace.path)
	if err != nil || len(reopened.data.Teams[team.ID].Members) != 2 {
		test.Fatal("membership did not persist")
	}
}
func TestEligibilityPrivacyAndCapacity(test *testing.T) {
	_, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "Owner", "Campus A", true)
	_, other := registerClient(test, router, "Other", "Campus B", true)
	_, private := registerClient(test, router, "Private", "Campus A", false)
	team := createTestTeam(test, owner, "same")
	requireStatus(test, owner.request("POST", "/api/teams/"+team.ID+"/invitations", gin.H{"recipientId": other.ID}), 409)
	requireStatus(test, owner.request("POST", "/api/teams/"+team.ID+"/invitations", gin.H{"recipientId": private.ID}), 409)
	requireStatus(test, owner.request("POST", "/api/teams", gin.H{"name": "Unknown rules", "competitionId": "unknown"}), 409)
	for _, path := range []string{"/api/competitions/same/matches?university=cross", "/api/competitions/unknown/matches"} {
		response := owner.request("GET", path, nil)
		requireStatus(test, response, 200)
		if response.Body.String() != "[]" {
			test.Fatal("ineligible match leaked")
		}
	}
	response := owner.request("GET", "/api/competitions/cross/matches", nil)
	if strings.Contains(response.Body.String(), private.ID) || !strings.Contains(response.Body.String(), other.ID) {
		test.Fatal("privacy/filter failure")
	}
}
func TestConcurrentAcceptanceCannotOverfill(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "Owner", "Campus A", true)
	first, firstProfile := registerClient(test, router, "First", "Campus B", true)
	second, secondProfile := registerClient(test, router, "Second", "Campus C", true)
	team := createTestTeam(test, owner, "cross")
	firstInvite := sendTestInvite(test, owner, team, firstProfile)
	secondInvite := sendTestInvite(test, owner, team, secondProfile)
	var wait sync.WaitGroup
	statuses := make(chan int, 2)
	for index, client := range []*testClient{first, second} {
		invitation := []Invitation{firstInvite, secondInvite}[index]
		wait.Add(1)
		go func(client *testClient, invitation Invitation) {
			defer wait.Done()
			statuses <- client.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}).Code
		}(client, invitation)
	}
	wait.Wait()
	close(statuses)
	accepted, rejected := 0, 0
	for status := range statuses {
		if status == 200 {
			accepted++
		}
		if status == 409 {
			rejected++
		}
	}
	if accepted != 1 || rejected != 1 || len(workspace.data.Teams[team.ID].Members) != 2 {
		test.Fatal("capacity invariant violated")
	}
}
func TestDeclineCancelAndRevalidation(test *testing.T) {
	_, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "Owner", "Campus A", true)
	recipient, profile := registerClient(test, router, "Recipient", "Campus A", true)
	team := createTestTeam(test, owner, "same")
	invitation := sendTestInvite(test, owner, team, profile)
	profile.University = "Campus B"
	requireStatus(test, recipient.request("PATCH", "/api/profile/me", profile), 200)
	requireStatus(test, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 409)
	requireStatus(test, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "declined"}), 200)
	requireStatus(test, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 409)
	profile.University = "Campus A"
	requireStatus(test, recipient.request("PATCH", "/api/profile/me", profile), 200)
	invitation = sendTestInvite(test, owner, team, profile)
	requireStatus(test, owner.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "cancelled"}), 200)
	requireStatus(test, recipient.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 409)
}
func TestFailedWriteRollsBack(test *testing.T) {
	workspace, _ := setupWorkspace(test)
	blocker := filepath.Join(test.TempDir(), "file")
	if err := os.WriteFile(blocker, []byte("not a directory"), 0600); err != nil {
		test.Fatal(err)
	}
	workspace.path = filepath.Join(blocker, "workspace.json")
	err := workspace.commit(func() error { workspace.data.Teams["test"] = Team{ID: "test"}; return nil })
	if err == nil || len(workspace.data.Teams) != 0 {
		test.Fatal("failed write did not roll back")
	}
}

func TestGroupManagementAuthorization(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "Owner", "Campus A", true)
	member, profile := registerClient(test, router, "Member", "Campus B", true)
	outsider, _ := registerClient(test, router, "Outsider", "Campus C", true)
	team := createTestTeam(test, owner, "cross")
	invitation := sendTestInvite(test, owner, team, profile)
	requireStatus(test, member.request("POST", "/api/invitations/"+invitation.ID+"/respond", gin.H{"status": "accepted"}), 200)
	path := "/api/teams/" + team.ID + "/manage"
	requireStatus(test, outsider.request("POST", path, gin.H{"action": "rename", "name": "Hijacked"}), 403)
	requireStatus(test, member.request("POST", path, gin.H{"action": "rename", "name": "Hijacked"}), 403)
	requireStatus(test, owner.request("POST", path, gin.H{"action": "rename", "name": "Updated group"}), 200)
	if workspace.data.Teams[team.ID].Name != "Updated group" {
		test.Fatal("rename not applied")
	}
	requireStatus(test, owner.request("POST", path, gin.H{"action": "leave"}), 409)
	requireStatus(test, owner.request("POST", path, gin.H{"action": "transfer", "memberId": profile.ID}), 200)
	requireStatus(test, owner.request("POST", path, gin.H{"action": "rename", "name": "Unauthorized"}), 403)
	requireStatus(test, owner.request("POST", path, gin.H{"action": "leave"}), 200)
	if len(workspace.data.Teams[team.ID].Members) != 1 {
		test.Fatal("leave did not update roster")
	}
	requireStatus(test, member.request("POST", path, gin.H{"action": "leave"}), 200)
	if _, exists := workspace.data.Teams[team.ID]; exists {
		test.Fatal("empty group remains")
	}
	if len(workspace.data.Invitations) != 0 {
		test.Fatal("orphaned invitation remains")
	}
}
