package main

import (
	"encoding/json"
	"testing"
)

func TestDraftChatPrivacyAndUnknown(t *testing.T) {
	t.Setenv("AI_PROVIDER", "gemini")
	t.Setenv("GEMINI_API_KEY", "")
	_, router := setupWorkspace(t)
	owner, _ := registerClient(t, router, "QuestionOwner", "", false)
	other, _ := registerClient(t, router, "QuestionOther", "", false)
	response := owner.request("POST", "/api/drafts", DraftRevision{DraftFields: DraftFields{Title: "Private fixture", UniversityPolicy: "unknown"}})
	requireStatus(t, response, 200)
	var d CompetitionDraft
	json.Unmarshal(response.Body.Bytes(), &d)
	path := "/api/drafts/" + d.ID + "/ask"
	requireStatus(t, other.request("POST", path, AskRequest{"deadline?"}), 404)
	requireStatus(t, (&testClient{router: router}).request("POST", path, AskRequest{"deadline?"}), 401)
	requireStatus(t, owner.request("POST", path, AskRequest{""}), 400)
	requireStatus(t, owner.request("POST", path, AskRequest{"deadline?"}), 503)
	c := draftCompetition(d)
	if c.TeamMax != 0 || c.TeamMin != 0 || c.UniversityPolicy != "unknown" {
		t.Fatal("invented eligibility")
	}
}
