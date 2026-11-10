package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"mime/multipart"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"
)

func TestPublishSourcesAndSnapshot(t *testing.T) {
	w, r := setupWorkspace(t)
	owner, _ := registerClient(t, r, "PublishingOwner", "", false)
	other, _ := registerClient(t, r, "OtherReader", "", false)
	admin, profile := registerClient(t, r, "Moderator", "", false)
	t.Setenv("ADMIN_USER_IDS", profile.ID)
	fields := DraftRevision{DraftFields: DraftFields{Title: "Test-only publication", Category: "Science", SourceURL: "https://example.test/event", Caption: "Deadline 2030-12-01", RegistrationStart: "2030-11-01", Deadline: "2030-12-01", UniversityPolicy: "cross_university", Evidence: []SourceEvidence{{Field: "deadline", Source: "caption", Quote: "2030-12-01"}}}}
	response := owner.request("POST", "/api/drafts", fields)
	requireStatus(t, response, 200)
	var d CompetitionDraft
	json.Unmarshal(response.Body.Bytes(), &d)
	png, _ := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=")
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	for i := 0; i < 2; i++ {
		part, _ := writer.CreateFormFile("poster", "slide.png")
		part.Write(png)
	}
	writer.WriteField("version", strconv.Itoa(d.Version))
	writer.WriteField("cover", "1")
	writer.Close()
	request := httptest.NewRequest("POST", "/api/drafts/"+d.ID+"/sources", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.AddCookie(owner.cookie)
	response = httptest.NewRecorder()
	r.ServeHTTP(response, request)
	requireStatus(t, response, 200)
	json.Unmarshal(response.Body.Bytes(), &d)
	if len(d.Sources) != 2 || d.PosterKey != d.Sources[1].Key {
		t.Fatal("all slides or selected cover lost")
	}
	requireStatus(t, other.request("GET", "/api/drafts/"+d.ID+"/sources/"+d.Sources[0].Key, nil), 404)
	requireStatus(t, other.request("GET", "/api/competitions/"+d.ID, nil), 404)
	requireStatus(t, owner.request("POST", "/api/drafts/"+d.ID+"/submit", gin.H{"version": d.Version, "consent": false}), 400)
	requireStatus(t, owner.request("POST", "/api/drafts/"+d.ID+"/submit", gin.H{"version": d.Version, "consent": true}), 200)
	requireStatus(t, owner.request("POST", "/api/admin/reviews/"+d.ID, gin.H{"version": d.Version, "action": "approve"}), 403)
	requireStatus(t, admin.request("POST", "/api/admin/reviews/"+d.ID, gin.H{"version": d.Version - 1, "action": "approve"}), 409)
	requireStatus(t, admin.request("POST", "/api/admin/reviews/"+d.ID, gin.H{"version": d.Version, "action": "approve"}), 200)
	response = other.request("GET", "/api/competitions/"+d.ID, nil)
	requireStatus(t, response, 200)
	var published Competition
	json.Unmarshal(response.Body.Bytes(), &published)
	if published.UniversityPolicy != "unknown" || len(published.Sources) != 2 || published.PosterImage != published.Sources[1] {
		t.Fatal("unsafe eligibility or lost sources")
	}
	for _, path := range published.Sources {
		requireStatus(t, (&testClient{router: r}).request("GET", path, nil), 200)
	}
	fields.Version = d.Version
	fields.Title = "Private revised title"
	requireStatus(t, owner.request("PATCH", "/api/drafts/"+d.ID, fields), 200)
	response = other.request("GET", "/api/competitions/"+d.ID, nil)
	json.Unmarshal(response.Body.Bytes(), &published)
	if published.Title != "Test-only publication" {
		t.Fatal("private edit leaked")
	}
	requireStatus(t, admin.request("POST", "/api/admin/reviews/"+d.ID, gin.H{"version": d.Version, "action": "approve"}), 409)
	reopened, err := openWorkspace(w.path)
	if err != nil {
		t.Fatal(err)
	}
	if len(reopened.data.Published[d.ID].Sources) != 2 {
		t.Fatal("publication did not persist")
	}
}
func TestRegistrationBoundaries(t *testing.T) {
	now, _ := time.Parse(time.RFC3339, "2026-10-28T12:00:00+07:00")
	cases := []struct {
		c    Competition
		want string
	}{
		{Competition{RegistrationStart: "2026-10-01", RegistrationDeadline: "2026-11-09"}, "open"},
		{Competition{RegistrationStart: "2026-11-01", RegistrationDeadline: "2026-11-09"}, "upcoming"},
		{Competition{RegistrationDeadline: "2026-10-27"}, "closed"},
		{Competition{RegistrationDeadline: "2026-11-09"}, "unknown"},
		{Competition{RegistrationStart: "2026-10-01", RegistrationDeadline: "2026-10-28"}, "unknown"},
		{Competition{RegistrationStart: "2026-10-01", RegistrationDeadline: "2026-10-28", DeadlineAt: "2026-10-28T11:00:00+07:00"}, "closed"},
	}
	for _, test := range cases {
		if got := registrationState(test.c, now); got != test.want {
			t.Errorf("got %s want %s", got, test.want)
		}
	}
}
func TestEvidenceRejectsInventedCaptionAndInvalidSlide(t *testing.T) {
	items := []SourceEvidence{{Field: "deadline", Source: "caption", Quote: "invented"}, {Field: "deadline", Source: "caption", Quote: "Nov 9"}, {Field: "team_max", Source: "image", Slide: 3, Quote: "3 members"}, {Field: "team_max", Source: "image", Slide: 2, Quote: "3 members"}}
	got := cleanEvidence(items, "Deadline Nov 9", 2)
	if len(got) != 2 || got[0].Quote != "Nov 9" || got[1].Slide != 2 {
		t.Fatalf("invalid evidence: %+v", got)
	}
}
