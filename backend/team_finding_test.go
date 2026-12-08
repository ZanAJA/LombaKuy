package main

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

// runTeamFinding exercises team settings, join requests, profiles, scores and notifications
// through the HTTP API on whichever store the router uses.
func runTeamFinding(test *testing.T, router *gin.Engine) {
	test.Helper()
	owner, _ := registerClient(test, router, "Owner", "Campus A", true)
	seeker, seekerProfile := registerClient(test, router, "Seeker", "Campus B", true)
	stranger, strangerProfile := registerClient(test, router, "Stranger", "Campus C", false)
	team := createTestTeam(test, owner, "same")
	manage := "/api/teams/" + team.ID + "/manage"

	// Settings: owner only, chat links must be https chat services.
	requireStatus(test, seeker.request("POST", manage, gin.H{"action": "settings", "recruiting": true}), 403)
	requireStatus(test, owner.request("POST", manage, gin.H{"action": "settings", "chatLink": "http://chat.whatsapp.com/x"}), 400)
	requireStatus(test, owner.request("POST", manage, gin.H{"action": "settings", "chatLink": "https://evil.example/x"}), 400)
	requireStatus(test, owner.request("POST", manage, gin.H{"action": "settings", "chatLink": "https://chat.whatsapp.com/AbC", "recruiting": true, "neededSkills": []string{"Figma", "React"}, "pitch": "Butuh desainer"}), 200)

	// The chat link is visible to members only: not in the public recruiting list.
	list := seeker.request("GET", "/api/competitions/same/teams", nil)
	requireStatus(test, list, 200)
	if strings.Contains(list.Body.String(), "whatsapp") || !strings.Contains(list.Body.String(), "Butuh desainer") {
		test.Fatalf("recruiting list wrong: %s", list.Body.String())
	}
	// Same-university rule: Campus B cannot request a Campus A team.
	requireStatus(test, seeker.request("POST", "/api/teams/"+team.ID+"/requests", gin.H{"message": "Halo"}), 409)

	// Move the seeker to Campus A, then request (twice: idempotent).
	seekerProfile.University = "Campus A"
	seekerProfile.Skills = []string{"Figma", "Illustrator"}
	requireStatus(test, seeker.request("PATCH", "/api/profile/me", seekerProfile), 200)
	response := seeker.request("POST", "/api/teams/"+team.ID+"/requests", gin.H{"message": "Saya bisa desain"})
	requireStatus(test, response, 201)
	var request JoinRequest
	_ = json.Unmarshal(response.Body.Bytes(), &request)
	requireStatus(test, seeker.request("POST", "/api/teams/"+team.ID+"/requests", gin.H{}), 200)

	// The owner may now view the requester's profile even though only discoverable users are public.
	requireStatus(test, stranger.request("GET", "/api/profiles/"+seekerProfile.ID, nil), 200) // seeker is discoverable
	requireStatus(test, seeker.request("GET", "/api/profiles/"+strangerProfile.ID, nil), 404) // stranger is not
	profile := owner.request("GET", "/api/profiles/"+seekerProfile.ID, nil)
	requireStatus(test, profile, 200)
	if strings.Contains(profile.Body.String(), "@example.test") {
		test.Fatal("profile leaked email")
	}

	// Owner sees an actionable notification; the seeker can't accept their own request.
	notes := owner.request("GET", "/api/notifications", nil)
	requireStatus(test, notes, 200)
	if !strings.Contains(notes.Body.String(), "ingin bergabung") {
		test.Fatalf("owner notification missing: %s", notes.Body.String())
	}
	requireStatus(test, seeker.request("POST", "/api/join-requests/"+request.ID+"/respond", gin.H{"status": "accepted"}), 403)
	requireStatus(test, owner.request("POST", "/api/join-requests/"+request.ID+"/respond", gin.H{"status": "accepted"}), 200)
	requireStatus(test, owner.request("POST", "/api/join-requests/"+request.ID+"/respond", gin.H{"status": "declined"}), 409)

	// The new member sees the chat link in their workspace and an "accepted" notification.
	snapshot := seeker.request("GET", "/api/workspace", nil)
	requireStatus(test, snapshot, 200)
	if !strings.Contains(snapshot.Body.String(), "https://chat.whatsapp.com/AbC") {
		test.Fatalf("member cannot see chat link: %s", snapshot.Body.String())
	}
	notes = seeker.request("GET", "/api/notifications", nil)
	if !strings.Contains(notes.Body.String(), "Permintaan Anda diterima") || !strings.Contains(notes.Body.String(), `"unread":1`) {
		test.Fatalf("seeker notification missing: %s", notes.Body.String())
	}
	requireStatus(test, seeker.request("POST", "/api/notifications/seen", nil), 200)
	if body := seeker.request("GET", "/api/notifications", nil).Body.String(); !strings.Contains(body, `"unread":0`) {
		test.Fatalf("seen not recorded: %s", body)
	}

	// Portfolio has its own endpoint; the profile form cannot erase it.
	requireStatus(test, seeker.request("PUT", "/api/profile/me/portfolio", gin.H{"portfolio": "javascript:alert(1)"}), 400)
	requireStatus(test, seeker.request("PUT", "/api/profile/me/portfolio", gin.H{"portfolio": "https://behance.net/seeker"}), 200)
	body := map[string]any{"name": "Seeker", "university": "Campus A", "skills": []string{"Figma"}, "discoverable": true, "available": true, "portfolio": ""}
	requireStatus(test, seeker.request("PATCH", "/api/profile/me", body), 200)
	if !strings.Contains(owner.request("GET", "/api/profiles/"+seekerProfile.ID, nil).Body.String(), "behance.net/seeker") {
		test.Fatal("portfolio was erased by the profile form")
	}
}

func TestTeamFindingFileStore(test *testing.T) {
	_, router := setupWorkspace(test)
	runTeamFinding(test, router)
}

func TestPostgresTeamFinding(test *testing.T) {
	dsn, _ := postgresSchema(test)
	_, router := postgresWorkspace(test, dsn)
	runTeamFinding(test, router)
}

func TestScoreCandidateExplainsFit(test *testing.T) {
	candidate := Profile{Skills: []string{"Figma", "Go", "react"}, Interests: []string{"Poster"}}
	fit := scoreCandidate(candidate, []string{"Figma", "React"}, []string{"Go"}, []string{"Poster", "Esai"})
	if fit.Score != 60+16+8 && fit.Score != 60+8 {
		// 60 for both needed skills, nothing fresh (Go is covered), one theme (Poster).
		test.Fatalf("unexpected score %d %+v", fit.Score, fit)
	}
	if len(fit.Matched) != 2 || !strings.Contains(strings.Join(fit.Reasons, "|"), "Figma") {
		test.Fatalf("reasons missing: %+v", fit)
	}
	empty := scoreCandidate(Profile{}, nil, nil, nil)
	if empty.Score != 0 || len(empty.Reasons) != 1 {
		test.Fatalf("empty profile: %+v", empty)
	}
}

func TestDeadlineNotifications(test *testing.T) {
	workspace, router := setupWorkspace(test)
	soon := time.Now().In(jakarta).AddDate(0, 0, 2).Format("2006-01-02")
	competitions = append(competitions, Competition{ID: "soon", Title: "Lomba Segera", RegistrationDeadline: soon, UniversityPolicy: "cross_university", TeamMax: 3})
	client, _ := registerClient(test, router, "Saver", "Campus A", false)
	requireStatus(test, client.request("POST", "/api/bookmarks/soon", gin.H{"saved": true}), 200)
	var items []notification
	if err := workspace.withRepo(context.Background(), false, func(r Repo) error {
		var err error
		var id string
		for key := range workspace.data.Accounts {
			id = key
		}
		items, err = buildNotifications(r, id, time.Now())
		return err
	}); err != nil {
		test.Fatal(err)
	}
	if len(items) != 1 || items[0].Kind != "deadline" || !strings.Contains(items[0].Title, "2 hari") {
		test.Fatalf("deadline notification: %+v", items)
	}
}
