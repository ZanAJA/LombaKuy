package main

import (
	"math"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/gin-gonic/gin"
)

// Duplicate detection: before someone submits a poster, compare it with every public
// competition (and other drafts waiting for review) so the same event is not listed twice.

type duplicateInput struct {
	ExcludeID       string `json:"excludeId"`
	Title           string `json:"title"`
	Organizer       string `json:"organizer"`
	Deadline        string `json:"deadline"`
	SourceURL       string `json:"sourceUrl"`
	RegistrationURL string `json:"registrationUrl"`
}

type duplicateCandidate struct {
	ID         string   `json:"id"`
	Title      string   `json:"title"`
	Organizer  string   `json:"organizer"`
	Deadline   string   `json:"deadline"`
	PosterURL  string   `json:"posterImage,omitempty"`
	Status     string   `json:"status"` // published or pending (waiting for review)
	Score      int      `json:"score"`
	Level      string   `json:"level"` // likely or possible
	Reasons    []string `json:"reasons"`
	OpenTarget bool     `json:"openTarget"`
}

var titleNoise = map[string]bool{
	"lomba": true, "kompetisi": true, "competition": true, "contest": true, "nasional": true, "national": true,
	"tingkat": true, "mahasiswa": true, "se": true, "indonesia": true, "the": true, "of": true, "dan": true, "and": true,
	"tahun": true, "ke": true, "international": true, "internasional": true, "open": true, "festival": true,
}

func titleWords(title string) []string {
	words := []string{}
	tokens := strings.FieldsFunc(strings.ToLower(title), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	for _, token := range tokens {
		if titleNoise[token] || len(token) < 2 {
			continue
		}
		if n, err := strconv.Atoi(token); err == nil && (n >= 1990 || n < 50) {
			continue // years and edition numbers change every year
		}
		if roman := strings.Trim(token, "ivxlc"); roman == "" && len(token) <= 4 {
			continue // edition numbers like "xii"
		}
		words = append(words, token)
	}
	return words
}

// titleSimilarity is the share of distinctive title words two titles have in common.
func titleSimilarity(a, b string) float64 {
	wa, wb := titleWords(a), titleWords(b)
	if len(wa) == 0 || len(wb) == 0 {
		return 0
	}
	shared := 0
	for _, x := range wa {
		for _, y := range wb {
			if tokenMatches(x, y) {
				shared++
				break
			}
		}
	}
	return 2 * float64(shared) / float64(len(wa)+len(wb))
}

func normalizedLink(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Hostname() == "" {
		return ""
	}
	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	path := strings.TrimRight(u.EscapedPath(), "/")
	// Link shorteners and social hosts only mean something together with their path.
	return host + path
}

var shareHosts = []string{"instagram.com", "linktr.ee", "bit.ly", "s.id", "forms.gle", "docs.google.com", "drive.google.com", "linkr.bio", "tinyurl.com"}

func organizerSimilar(a, b string) bool {
	wa, wb := titleWords(a), titleWords(b)
	if len(wa) == 0 || len(wb) == 0 {
		return false
	}
	for _, x := range wa {
		for _, y := range wb {
			if len(x) >= 3 && tokenMatches(x, y) {
				return true
			}
		}
	}
	return false
}

func parseDay(value string) (time.Time, bool) {
	for _, layout := range []string{"2006-01-02", "2 January 2006"} {
		if t, err := time.Parse(layout, strings.TrimSpace(value)); err == nil {
			return t, true
		}
	}
	return time.Time{}, false
}

func duplicateScore(in duplicateInput, c Competition) (int, []string) {
	reasons := []string{}
	score := 0.0
	inLinks := map[string]bool{}
	for _, raw := range []string{in.SourceURL, in.RegistrationURL} {
		if link := normalizedLink(raw); link != "" {
			inLinks[link] = true
		}
	}
	for _, raw := range []string{c.OfficialLink} {
		link := normalizedLink(raw)
		if link == "" || !inLinks[link] {
			continue
		}
		bareShare := false
		for _, host := range shareHosts {
			if link == host {
				bareShare = true
			}
		}
		if !bareShare {
			score += 60
			reasons = append(reasons, "Link resmi sama")
		}
	}
	similarity := titleSimilarity(in.Title, c.Title)
	switch {
	case similarity >= 0.99:
		score += 55
		reasons = append(reasons, "Judul sama")
	case similarity >= 0.75:
		score += 45
		reasons = append(reasons, "Judul hampir sama")
	case similarity >= 0.6:
		score += 35
		reasons = append(reasons, "Judul mirip")
	case similarity >= 0.4:
		score += 12
	}
	if organizerSimilar(in.Organizer, c.Organizer) {
		score += 15
		reasons = append(reasons, "Penyelenggara sama")
	}
	if a, ok := parseDay(in.Deadline); ok {
		for _, value := range []string{c.RegistrationDeadline, c.DeadlineLong, c.Deadline} {
			if b, ok := parseDay(value); ok {
				days := math.Abs(a.Sub(b).Hours() / 24)
				if days <= 1 {
					score += 20
					reasons = append(reasons, "Deadline sama")
				} else if days <= 45 && similarity >= 0.4 {
					score += 8
					reasons = append(reasons, "Deadline berdekatan")
				} else if days > 200 && similarity >= 0.6 {
					// Same event, different year: a new edition, not a duplicate.
					score -= 25
				}
				break
			}
		}
	}
	return int(math.Max(0, math.Min(100, math.Round(score)))), reasons
}

func findDuplicates(in duplicateInput, published []Competition, pending []CompetitionDraft, admin bool) []duplicateCandidate {
	found := []duplicateCandidate{}
	add := func(c Competition, status string) {
		if c.ID == in.ExcludeID {
			return
		}
		score, reasons := duplicateScore(in, c)
		if score < 40 {
			return
		}
		level := "possible"
		if score >= 70 {
			level = "likely"
		}
		found = append(found, duplicateCandidate{ID: c.ID, Title: c.Title, Organizer: c.Organizer, Deadline: c.DeadlineLong, PosterURL: c.PosterImage, Status: status, Score: score, Level: level, Reasons: reasons, OpenTarget: status == "published"})
	}
	for _, c := range published {
		add(c, "published")
	}
	for _, d := range pending {
		c := Competition{ID: d.ID, Title: d.Title, Organizer: d.Organizer, DeadlineLong: d.Deadline, RegistrationDeadline: d.Deadline, OfficialLink: d.SourceURL}
		if c.OfficialLink == "" {
			c.OfficialLink = d.RegistrationURL
		}
		before := len(found)
		add(c, "pending")
		if len(found) > before && !admin {
			// Someone else's submission: say it exists, but not which draft it is.
			found[len(found)-1].ID = ""
			found[len(found)-1].PosterURL = ""
		}
	}
	sort.SliceStable(found, func(i, j int) bool { return found[i].Score > found[j].Score })
	if len(found) > 5 {
		found = found[:5]
	}
	return found
}

func (w *Workspace) searchRoutes(api *gin.RouterGroup) {
	api.GET("/search", w.search)
	api.POST("/competitions/duplicates", w.auth, w.checkDuplicates)
}

func (w *Workspace) checkDuplicates(c *gin.Context) {
	var in duplicateInput
	if c.ShouldBindJSON(&in) != nil || len(in.Title) > 300 || len(in.Organizer) > 300 || len(in.SourceURL) > 2000 || len(in.RegistrationURL) > 2000 {
		fail(c, 400, "Data lomba tidak valid")
		return
	}
	if strings.TrimSpace(in.Title) == "" && in.SourceURL == "" && in.RegistrationURL == "" {
		c.JSON(200, []duplicateCandidate{})
		return
	}
	if w.hit(c.Request.Context(), "duplicates:"+c.GetString("userID"), time.Minute) > 60 {
		fail(c, 429, "Terlalu banyak pengecekan. Coba lagi sebentar lagi.")
		return
	}
	var items []Competition
	var pending []CompetitionDraft
	if !w.read(c, func(r Repo) (err error) {
		if items, err = catalogItems(r); err != nil {
			return err
		}
		pending, err = r.PendingDrafts()
		return err
	}) {
		return
	}
	c.JSON(200, findDuplicates(in, items, pending, w.isAdmin(c.GetString("userID"))))
}
