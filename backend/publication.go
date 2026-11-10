package main

import (
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"net/url"
	"os"
	"sort"
	"strings"
	"time"
)

func validCategory(s string) bool {
	return contains([]string{"Technology", "Business", "Design", "Science", "Social", "Essay", "Other"}, s)
}
func safeSourceURL(raw string) bool {
	if raw == "" {
		return true
	}
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Hostname() != "" && u.User == nil
}
func cleanEvidence(items []SourceEvidence, caption string, slides int) []SourceEvidence {
	result := []SourceEvidence{}
	for _, e := range items {
		if len(result) >= 30 {
			break
		}
		if !contains([]string{"title", "organizer", "deadline", "team_min", "team_max", "university_policy", "registration_url"}, e.Field) || len(e.Quote) == 0 || len(e.Quote) > 500 {
			continue
		}
		if e.Source == "caption" && strings.Contains(caption, e.Quote) {
			e.Slide = 0
			result = append(result, e)
		}
		if e.Source == "image" && e.Slide >= 1 && e.Slide <= slides {
			result = append(result, e)
		}
	}
	return result
}
func registrationState(c Competition, now time.Time) string {
	if c.DeadlineAt != "" {
		if end, err := time.Parse(time.RFC3339, c.DeadlineAt); err == nil && !now.Before(end) {
			return "closed"
		}
	}
	day := now.In(time.FixedZone("WIB", 7*3600)).Format("2006-01-02")
	end := c.RegistrationDeadline
	if end == "" {
		if parsed, err := time.Parse("2 January 2006", c.DeadlineLong); err == nil {
			end = parsed.Format("2006-01-02")
		}
	}
	if end != "" && day > end {
		return "closed"
	}
	if c.RegistrationStart != "" && day < c.RegistrationStart {
		return "upcoming"
	}
	if day == end && c.DeadlineAt == "" {
		return "unknown"
	}
	// A date alone is not proof registration is currently open.
	if c.RegistrationStart != "" && end != "" && day >= c.RegistrationStart && day <= end {
		return "open"
	}
	return "unknown"
}
func catalogState(c Competition) Competition {
	c.RegistrationState = registrationState(c, time.Now())
	labels := map[string]string{"open": "Pendaftaran dibuka", "closed": "Pendaftaran ditutup", "upcoming": "Segera dibuka", "unknown": "Status pendaftaran belum dipastikan"}
	c.Status = labels[c.RegistrationState]
	return c
}
func publishedCompetition(d CompetitionDraft) Competition {
	c := Competition{ID: d.ID, Title: d.Title, Organizer: d.Organizer, Category: d.Category, Description: d.Notes, OfficialLink: d.SourceURL, Deadline: d.Deadline, DeadlineLong: d.Deadline, RegistrationDeadline: d.Deadline, RegistrationStart: d.RegistrationStart, UniversityPolicy: "unknown", Fee: "Belum diketahui", Format: "Belum diketahui", Evidence: d.Evidence, Caption: d.Caption, RequirementsList: []string{}, Timeline: []map[string]string{}, Themes: []string{}, Sources: []string{}}
	if c.OfficialLink == "" {
		c.OfficialLink = d.RegistrationURL
	}
	if d.TeamMin != nil {
		c.TeamMin = *d.TeamMin
	}
	if d.TeamMax != nil {
		c.TeamMax = *d.TeamMax
	}
	if d.Deadline != "" {
		if date, err := time.Parse("2006-01-02", d.Deadline); err == nil {
			c.DeadlineLong = date.Format("2 January 2006")
		}
	}
	for _, source := range draftSources(d) {
		path := fmt.Sprintf("/api/competitions/%s/sources/%s", d.ID, source.Key)
		c.Sources = append(c.Sources, path)
		if (c.PosterImage == "" || source.Key == d.PosterKey) && strings.HasPrefix(source.Media, "image/") {
			c.PosterImage = path
		}
	}
	return catalogState(c)
}
func (w *Workspace) publicCatalog(c *gin.Context) {
	w.mutex.Lock()
	defer w.mutex.Unlock()
	items := []Competition{}
	for _, base := range competitions {
		items = append(items, catalogState(base))
	}
	for _, d := range w.data.Published {
		items = append(items, publishedCompetition(d))
	}
	rank := map[string]int{"open": 0, "upcoming": 1, "unknown": 2, "closed": 3}
	sort.SliceStable(items, func(i, j int) bool {
		if rank[items[i].RegistrationState] != rank[items[j].RegistrationState] {
			return rank[items[i].RegistrationState] < rank[items[j].RegistrationState]
		}
		return items[i].ID < items[j].ID
	})
	c.JSON(200, items)
}
func (w *Workspace) lookupCompetition(id string) (Competition, bool) {
	w.mutex.Lock()
	defer w.mutex.Unlock()
	if d, ok := w.data.Published[id]; ok {
		return publishedCompetition(d), true
	}
	c, ok := getCompetition(id)
	return catalogState(c), ok
}
func (w *Workspace) publicCompetition(c *gin.Context) {
	item, ok := w.lookupCompetition(c.Param("id"))
	if !ok {
		fail(c, 404, "Competition not found")
		return
	}
	c.JSON(200, item)
}
func (w *Workspace) submitDraft(c *gin.Context) {
	var input struct {
		Version int  `json:"version"`
		Consent bool `json:"consent"`
	}
	if c.ShouldBindJSON(&input) != nil || !input.Consent {
		fail(c, 400, "Confirm that the draft text and all source files may be published")
		return
	}
	w.mutex.Lock()
	defer w.mutex.Unlock()
	d, ok := w.data.Drafts[c.Param("id")]
	if !ok || d.Owner != c.GetString("userID") {
		fail(c, 404, "Draft not found")
		return
	}
	if input.Version != d.Version {
		fail(c, 409, "Save and reload the latest draft before submitting")
		return
	}
	if d.SourceURL == "" && d.RegistrationURL == "" {
		fail(c, 400, "Add an official source URL before submitting")
		return
	}
	d.ReviewStatus = "pending"
	d.SubmittedVersion = d.Version
	d.ReviewNote = ""
	if err := w.commit(func() error { w.data.Drafts[d.ID] = d; return nil }); err != nil {
		fail(c, 500, "Submission could not be saved")
		return
	}
	c.JSON(200, d)
}
func (w *Workspace) listReviews(c *gin.Context) {
	w.mutex.Lock()
	defer w.mutex.Unlock()
	items := []CompetitionDraft{}
	for _, d := range w.data.Drafts {
		if d.ReviewStatus == "pending" {
			items = append(items, d)
		}
	}
	sort.Slice(items, func(i, j int) bool { return items[i].SavedAt.Before(items[j].SavedAt) })
	c.JSON(200, items)
}
func (w *Workspace) reviewDraft(c *gin.Context) {
	var input struct {
		Version int    `json:"version"`
		Action  string `json:"action"`
		Note    string `json:"note"`
	}
	if c.ShouldBindJSON(&input) != nil || !contains([]string{"approve", "reject"}, input.Action) || len(input.Note) > 1000 {
		fail(c, 400, "Invalid review")
		return
	}
	if input.Action == "reject" && strings.TrimSpace(input.Note) == "" {
		fail(c, 400, "Explain the correction needed")
		return
	}
	w.mutex.Lock()
	defer w.mutex.Unlock()
	d, ok := w.data.Drafts[c.Param("id")]
	if !ok {
		fail(c, 404, "Draft not found")
		return
	}
	if d.ReviewStatus != "pending" || d.Version != input.Version || d.SubmittedVersion != input.Version {
		fail(c, 409, "Review is stale; refresh the queue")
		return
	}
	d.ReviewNote = input.Note
	if input.Action == "approve" {
		d.ReviewStatus = "published"
	} else {
		d.ReviewStatus = "changes_requested"
	}
	if err := w.commit(func() error {
		w.data.Drafts[d.ID] = d
		if input.Action == "approve" {
			if w.data.Published == nil {
				w.data.Published = map[string]CompetitionDraft{}
			}
			// JSON copy prevents later edits to slices from altering the public snapshot.
			data, _ := json.Marshal(d)
			var snapshot CompetitionDraft
			json.Unmarshal(data, &snapshot)
			snapshot.History = nil
			snapshot.Owner = ""
			w.data.Published[d.ID] = snapshot
		}
		return nil
	}); err != nil {
		fail(c, 500, "Review could not be saved")
		return
	}
	c.JSON(200, d)
}
func (w *Workspace) askPublished(c *gin.Context) {
	item, ok := w.lookupCompetition(c.Param("id"))
	if !ok {
		fail(c, 404, "Competition not found")
		return
	}
	var input AskRequest
	if c.ShouldBindJSON(&input) != nil || strings.TrimSpace(input.Question) == "" || len(input.Question) > 1000 {
		fail(c, 400, "Question must contain 1-1000 characters")
		return
	}
	if !aiConfigured() {
		fail(c, 503, "AI is not configured")
		return
	}
	answer, err := guardedCompetitionAnswer(c.Request.Context(), item, input.Question, callAI)
	if err != nil {
		fail(c, 502, "AI response could not be checked")
		return
	}
	c.JSON(200, AskAnswer{Answer: answer, Source: item.OfficialLink, Mode: "ai"})
}
func draftSources(d CompetitionDraft) []DraftSource {
	if len(d.Sources) > 0 {
		return d.Sources
	}
	if d.PosterKey != "" {
		return []DraftSource{{Key: d.PosterKey, Media: d.PosterMedia}}
	}
	return []DraftSource{}
}
func (w *Workspace) serveSource(c *gin.Context, d CompetitionDraft, key string) {
	for _, s := range draftSources(d) {
		if s.Key == key && len(key) == 48 && !strings.ContainsAny(key, "/\\.") {
			data, err := os.ReadFile(w.posterPath(s.Key))
			if err != nil {
				fail(c, 404, "Source file unavailable")
				return
			}
			c.Header("X-Content-Type-Options", "nosniff")
			if s.Media == "application/pdf" {
				c.Header("Content-Disposition", "attachment; filename=source.pdf")
			}
			c.Data(200, s.Media, data)
			return
		}
	}
	fail(c, 404, "Source not found")
}
func (w *Workspace) readSource(c *gin.Context) {
	w.mutex.Lock()
	d, ok := w.data.Drafts[c.Param("id")]
	w.mutex.Unlock()
	if !ok || (d.Owner != c.GetString("userID") && !(w.isAdmin(c.GetString("userID")) && d.ReviewStatus == "pending")) {
		fail(c, 404, "Source not found")
		return
	}
	w.serveSource(c, d, c.Param("key"))
}
func (w *Workspace) publicSource(c *gin.Context) {
	w.mutex.Lock()
	d, ok := w.data.Published[c.Param("id")]
	w.mutex.Unlock()
	if !ok {
		fail(c, 404, "Source not found")
		return
	}
	w.serveSource(c, d, c.Param("key"))
}
