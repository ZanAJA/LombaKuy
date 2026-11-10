package main

import (
	"encoding/hex"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type SourceEvidence struct {
	Field  string `json:"field"`
	Source string `json:"source"`
	Slide  int    `json:"slide,omitempty"`
	Quote  string `json:"quote"`
}
type DraftSource struct {
	Key   string `json:"key"`
	Media string `json:"media"`
}
type DraftFields struct {
	RegistrationStart string           `json:"registrationStart"`
	Category          string           `json:"category"`
	SourceURL         string           `json:"sourceUrl"`
	Caption           string           `json:"caption"`
	Evidence          []SourceEvidence `json:"evidence"`

	Title            string `json:"title"`
	Organizer        string `json:"organizer"`
	Deadline         string `json:"deadline"`
	TeamMin          *int   `json:"teamMin"`
	TeamMax          *int   `json:"teamMax"`
	UniversityPolicy string `json:"universityPolicy"`
	Notes            string `json:"notes"`
	RegistrationURL  string `json:"registrationUrl"`
}
type DraftRevision struct {
	DraftFields
	Version int       `json:"version"`
	SavedAt time.Time `json:"savedAt"`
}
type CompetitionDraft struct {
	Sources          []DraftSource `json:"sources,omitempty"`
	ReviewStatus     string        `json:"reviewStatus"`
	ReviewNote       string        `json:"reviewNote,omitempty"`
	SubmittedVersion int           `json:"submittedVersion,omitempty"`

	DraftRevision
	ID          string          `json:"id"`
	Owner       string          `json:"ownerId"`
	History     []DraftRevision `json:"history"`
	PosterKey   string          `json:"posterKey,omitempty"`
	PosterMedia string          `json:"posterMedia,omitempty"`
}

func (workspace *Workspace) posterPath(key string) string {
	return filepath.Join(filepath.Dir(workspace.path), "posters", key)
}

func (workspace *Workspace) uploadDraftPoster(ctx *gin.Context) {
	file, err := ctx.FormFile("poster")
	if err != nil {
		fail(ctx, 400, "Attach a poster image under 'poster'")
		return
	}
	data, media, err := readPoster(file)
	if err != nil {
		fail(ctx, 400, err.Error())
		return
	}
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	draft, exists := workspace.data.Drafts[ctx.Param("id")]
	if !exists || draft.Owner != ctx.GetString("userID") {
		fail(ctx, 404, "Draft not found")
		return
	}
	key := newID()
	path := workspace.posterPath(key)
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		fail(ctx, 500, "Poster could not be saved")
		return
	}
	if err := os.WriteFile(path, data, 0600); err != nil {
		fail(ctx, 500, "Poster could not be saved")
		return
	}
	draft.ReviewStatus = "draft"
	draft.Sources = []DraftSource{{Key: key, Media: media}}
	draft.Version++
	draft.Evidence = nil
	draft.PosterKey, draft.PosterMedia = key, media
	if err := workspace.commit(func() error { workspace.data.Drafts[draft.ID] = draft; return nil }); err != nil {
		_ = os.Remove(path)
		fail(ctx, 500, "Poster could not be linked to the draft")
		return
	}
	ctx.JSON(200, draft)
}

func (workspace *Workspace) getDraftPoster(ctx *gin.Context) {
	workspace.mutex.Lock()
	draft, exists := workspace.data.Drafts[ctx.Param("id")]
	workspace.mutex.Unlock()
	if !exists || draft.Owner != ctx.GetString("userID") || draft.PosterKey == "" {
		fail(ctx, 404, "Poster not found")
		return
	}
	if len(draft.PosterKey) != 48 {
		fail(ctx, 500, "Invalid poster reference")
		return
	}
	if _, err := hex.DecodeString(draft.PosterKey); err != nil {
		fail(ctx, 500, "Invalid poster reference")
		return
	}
	if draft.PosterMedia != "image/png" && draft.PosterMedia != "image/jpeg" && draft.PosterMedia != "image/webp" && draft.PosterMedia != "application/pdf" {
		fail(ctx, 500, "Invalid poster media")
		return
	}
	data, err := os.ReadFile(workspace.posterPath(draft.PosterKey))
	if err != nil {
		fail(ctx, http.StatusNotFound, "Poster file not found")
		return
	}
	if draft.PosterMedia == "application/pdf" {
		ctx.Header("Content-Disposition", "attachment; filename=competition-source.pdf")
	}
	ctx.Data(http.StatusOK, draft.PosterMedia, data)
}

func (workspace *Workspace) listDrafts(ctx *gin.Context) {
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	result := []CompetitionDraft{}
	for _, draft := range workspace.data.Drafts {
		if draft.Owner == ctx.GetString("userID") {
			result = append(result, draft)
		}
	}
	sort.Slice(result, func(first, second int) bool { return result[first].SavedAt.After(result[second].SavedAt) })
	ctx.JSON(200, result)
}

func (workspace *Workspace) saveDraft(ctx *gin.Context) {
	var input DraftRevision
	if ctx.ShouldBindJSON(&input) != nil {
		fail(ctx, 400, "Invalid draft")
		return
	}
	input.Title = strings.TrimSpace(input.Title)
	input.Organizer = strings.TrimSpace(input.Organizer)
	input.RegistrationURL = strings.TrimSpace(input.RegistrationURL)
	if len(input.Title) < 2 || len(input.Title) > 200 || len(input.Organizer) > 200 || len(input.Notes) > 10000 || len(input.RegistrationURL) > 2000 {
		fail(ctx, 400, "Title must be 2–200 characters; organizer ≤200, notes ≤10000, URL ≤2000.")
		return
	}
	if input.UniversityPolicy != "unknown" && input.UniversityPolicy != "same_university" && input.UniversityPolicy != "cross_university" {
		fail(ctx, 400, "Invalid university policy")
		return
	}
	if (input.TeamMin != nil && (*input.TeamMin < 1 || *input.TeamMin > 20)) || (input.TeamMax != nil && (*input.TeamMax < 1 || *input.TeamMax > 20)) || (input.TeamMin != nil && input.TeamMax != nil && *input.TeamMin > *input.TeamMax) {
		fail(ctx, 400, "Team size must be between 1 and 20, with minimum no greater than maximum")
		return
	}
	if input.RegistrationStart != "" {
		if _, err := time.Parse("2006-01-02", input.RegistrationStart); err != nil || input.Deadline != "" && input.RegistrationStart > input.Deadline {
			fail(ctx, 400, "Invalid registration period")
			return
		}
	}
	if input.Deadline != "" {
		if _, err := time.Parse("2006-01-02", input.Deadline); err != nil {
			fail(ctx, 400, "Use a valid deadline date or leave it unknown")
			return
		}
	}
	if input.RegistrationURL != "" {
		address, err := url.Parse(input.RegistrationURL)
		if err != nil || (address.Scheme != "https" && address.Scheme != "http") || address.Hostname() == "" || address.User != nil {
			fail(ctx, 400, "Use an HTTP(S) URL without credentials")
			return
		}
	}
	if input.Category == "" {
		input.Category = "Other"
	}
	if !validCategory(input.Category) || len(input.Caption) > 8000 || len(input.SourceURL) > 2000 || !safeSourceURL(input.SourceURL) {
		fail(ctx, 400, "Invalid category, caption or source URL")
		return
	}
	input.Evidence = cleanEvidence(input.Evidence, input.Caption, 10)
	workspace.mutex.Lock()
	defer workspace.mutex.Unlock()
	draft := CompetitionDraft{ID: newID(), Owner: ctx.GetString("userID"), History: []DraftRevision{}}
	if ctx.Param("id") != "" {
		existing, found := workspace.data.Drafts[ctx.Param("id")]
		if !found || existing.Owner != ctx.GetString("userID") {
			fail(ctx, 404, "Draft not found")
			return
		}
		draft = existing
	}
	if input.Version != draft.Version {
		fail(ctx, 409, "This draft changed elsewhere. Reload drafts before editing again.")
		return
	}
	if draft.Version >= 100 {
		fail(ctx, 409, "This local draft reached its 100-revision limit.")
		return
	}
	if draft.Version > 0 {
		draft.History = append(append([]DraftRevision{}, draft.History...), draft.DraftRevision)
	}
	input.Version = draft.Version + 1
	input.SavedAt = time.Now().UTC()
	draft.DraftRevision = input
	draft.ReviewStatus = "draft"
	draft.ReviewNote = ""
	if err := workspace.commit(func() error { workspace.data.Drafts[draft.ID] = draft; return nil }); err != nil {
		fail(ctx, 500, "Draft could not be saved")
		return
	}
	ctx.JSON(200, draft)
}
