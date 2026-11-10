package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"mime/multipart"
	"net/http/httptest"
	"testing"
)

func TestDraftPosterIsPrivateAndPersists(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "PosterOwner", "", false)
	other, _ := registerClient(test, router, "PosterOther", "", false)
	response := owner.request("POST", "/api/drafts", DraftRevision{DraftFields: DraftFields{Title: "Poster draft", UniversityPolicy: "unknown"}})
	requireStatus(test, response, 200)
	var draft CompetitionDraft
	if err := json.Unmarshal(response.Body.Bytes(), &draft); err != nil {
		test.Fatal(err)
	}
	image, err := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=")
	if err != nil {
		test.Fatal(err)
	}
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("poster", "poster.png")
	if err != nil {
		test.Fatal(err)
	}
	if _, err := part.Write(image); err != nil {
		test.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		test.Fatal(err)
	}
	request := httptest.NewRequest("POST", "/api/drafts/"+draft.ID+"/poster", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.AddCookie(owner.cookie)
	uploaded := httptest.NewRecorder()
	router.ServeHTTP(uploaded, request)
	requireStatus(test, uploaded, 200)
	requireStatus(test, other.request("GET", "/api/drafts/"+draft.ID+"/poster", nil), 404)
	requireStatus(test, (&testClient{router: router}).request("GET", "/api/drafts/"+draft.ID+"/poster", nil), 401)
	poster := owner.request("GET", "/api/drafts/"+draft.ID+"/poster", nil)
	requireStatus(test, poster, 200)
	if !bytes.Equal(poster.Body.Bytes(), image) || poster.Header().Get("Content-Type") != "image/png" {
		test.Fatal("poster bytes or type changed")
	}
	reopened, err := openWorkspace(workspace.path)
	if err != nil {
		test.Fatal(err)
	}
	if reopened.data.Drafts[draft.ID].PosterKey == "" {
		test.Fatal("poster reference was not persisted")
	}
}

func TestDraftPrivacyHistoryAndPersistence(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "DraftOwner", "", false)
	other, _ := registerClient(test, router, "DraftOther", "", false)
	guest := &testClient{router: router}
	requireStatus(test, guest.request("GET", "/api/drafts", nil), 401)
	input := DraftRevision{DraftFields: DraftFields{Title: "Private fictional draft", UniversityPolicy: "unknown"}}
	response := owner.request("POST", "/api/drafts", input)
	requireStatus(test, response, 200)
	var draft CompetitionDraft
	if err := json.Unmarshal(response.Body.Bytes(), &draft); err != nil {
		test.Fatal(err)
	}
	if draft.Version != 1 || draft.Deadline != "" {
		test.Fatal("Missing values or version changed")
	}
	requireStatus(test, other.request("PATCH", "/api/drafts/"+draft.ID, draft), 404)
	response = other.request("GET", "/api/drafts", nil)
	if response.Body.String() != "[]" {
		test.Fatal("Private draft leaked")
	}
	draft.Title = "Corrected fictional draft"
	requireStatus(test, owner.request("PATCH", "/api/drafts/"+draft.ID, draft), 200)
	requireStatus(test, owner.request("PATCH", "/api/drafts/"+draft.ID, draft), 409)
	reopened, err := openWorkspace(workspace.path)
	if err != nil {
		test.Fatal(err)
	}
	saved := reopened.data.Drafts[draft.ID]
	if saved.Version != 2 || len(saved.History) != 1 || saved.History[0].Title != input.Title || saved.Title != draft.Title {
		test.Fatal("Draft revisions were not persisted")
	}
}

func TestDraftValidation(test *testing.T) {
	_, router := setupWorkspace(test)
	client, _ := registerClient(test, router, "DraftValidation", "", false)
	valid := DraftRevision{DraftFields: DraftFields{Title: "Fictional draft", UniversityPolicy: "unknown"}}
	for _, invalid := range []DraftFields{
		{Title: "x", UniversityPolicy: "unknown"},
		{Title: "Draft", UniversityPolicy: "verified"},
		{Title: "Draft", UniversityPolicy: "unknown", Deadline: "2026-02-30"},
		{Title: "Draft", UniversityPolicy: "unknown", RegistrationURL: "javascript:alert(1)"},
		{Title: "Draft", UniversityPolicy: "unknown", RegistrationURL: "https://user:password@example.test"},
	} {
		requireStatus(test, client.request("POST", "/api/drafts", DraftRevision{DraftFields: invalid}), 400)
	}
	requireStatus(test, client.request("POST", "/api/drafts", valid), 200)
	zero, two, three := 0, 2, 3
	requireStatus(test, client.request("POST", "/api/drafts", DraftRevision{DraftFields: DraftFields{Title: "Bad team", UniversityPolicy: "unknown", TeamMin: &zero}}), 400)
	requireStatus(test, client.request("POST", "/api/drafts", DraftRevision{DraftFields: DraftFields{Title: "Bad range", UniversityPolicy: "unknown", TeamMin: &three, TeamMax: &two}}), 400)
	response := client.request("POST", "/api/drafts", DraftRevision{DraftFields: DraftFields{Title: "Team draft", UniversityPolicy: "unknown", TeamMin: &two, TeamMax: &three}})
	requireStatus(test, response, 200)
	var draft CompetitionDraft
	if err := json.Unmarshal(response.Body.Bytes(), &draft); err != nil {
		test.Fatal(err)
	}
	if draft.TeamMin == nil || *draft.TeamMin != two || draft.TeamMax == nil || *draft.TeamMax != three {
		test.Fatal("Team range was not saved")
	}
}

func TestDraftPDFIsPrivateAndPersists(test *testing.T) {
	workspace, router := setupWorkspace(test)
	owner, _ := registerClient(test, router, "PosterOwner", "", false)
	other, _ := registerClient(test, router, "PosterOther", "", false)
	response := owner.request("POST", "/api/drafts", DraftRevision{DraftFields: DraftFields{Title: "Poster draft", UniversityPolicy: "unknown"}})
	requireStatus(test, response, 200)
	var draft CompetitionDraft
	if err := json.Unmarshal(response.Body.Bytes(), &draft); err != nil {
		test.Fatal(err)
	}
	image := []byte("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF")
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("poster", "guidebook.pdf")
	if err != nil {
		test.Fatal(err)
	}
	if _, err := part.Write(image); err != nil {
		test.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		test.Fatal(err)
	}
	request := httptest.NewRequest("POST", "/api/drafts/"+draft.ID+"/poster", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.AddCookie(owner.cookie)
	uploaded := httptest.NewRecorder()
	router.ServeHTTP(uploaded, request)
	requireStatus(test, uploaded, 200)
	requireStatus(test, other.request("GET", "/api/drafts/"+draft.ID+"/poster", nil), 404)
	requireStatus(test, (&testClient{router: router}).request("GET", "/api/drafts/"+draft.ID+"/poster", nil), 401)
	poster := owner.request("GET", "/api/drafts/"+draft.ID+"/poster", nil)
	requireStatus(test, poster, 200)
	if !bytes.Equal(poster.Body.Bytes(), image) || poster.Header().Get("Content-Type") != "application/pdf" {
		test.Fatal("poster bytes or type changed")
	}
	reopened, err := openWorkspace(workspace.path)
	if err != nil {
		test.Fatal(err)
	}
	if reopened.data.Drafts[draft.ID].PosterKey == "" {
		test.Fatal("poster reference was not persisted")
	}
}
