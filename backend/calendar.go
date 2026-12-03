package main

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// The personal calendar shows only dates that exist in the competition data. Nothing is
// guessed: an entry whose date cannot be read is listed as undated with its original text.

var calendarZone = loadCalendarZone()

func loadCalendarZone() *time.Location {
	if zone, err := time.LoadLocation("Asia/Jakarta"); err == nil {
		return zone
	}
	return time.FixedZone("WIB", 7*3600) // Jakarta has no daylight saving time.
}

type CalendarEvent struct {
	Kind  string `json:"kind"` // registration_start, registration_deadline or timeline
	Title string `json:"title"`
	Start string `json:"start,omitempty"` // YYYY-MM-DD in Asia/Jakarta
	End   string `json:"end,omitempty"`   // inclusive
	Time  string `json:"time,omitempty"`  // HH:MM WIB, when the data has a time
	Label string `json:"label,omitempty"` // the original date text of an undated entry
}

type CalendarItem struct {
	CompetitionID string          `json:"competitionId"`
	Title         string          `json:"title"`
	Organizer     string          `json:"organizer,omitempty"`
	Source        string          `json:"source"` // manual, team or both
	TeamName      string          `json:"teamName,omitempty"`
	Missing       bool            `json:"missing,omitempty"` // no longer in the catalog
	DatesKnown    bool            `json:"datesKnown"`
	Events        []CalendarEvent `json:"events"`
	Undated       []CalendarEvent `json:"undated"`
}

type CalendarClash struct {
	First  ClashSide `json:"first"`
	Second ClashSide `json:"second"`
	Start  string    `json:"start"` // the overlapping days
	End    string    `json:"end"`
}

type ClashSide struct {
	CompetitionID string `json:"competitionId"`
	Title         string `json:"title"`
	Event         string `json:"event"`
	Start         string `json:"start"`
	End           string `json:"end"`
}

type CalendarView struct {
	Timezone string          `json:"timezone"`
	Items    []CalendarItem  `json:"items"`
	Clashes  []CalendarClash `json:"clashes"`
}

var calendarMonths = map[string]time.Month{
	"januari": 1, "january": 1, "jan": 1,
	"februari": 2, "february": 2, "feb": 2, "pebruari": 2,
	"maret": 3, "march": 3, "mar": 3,
	"april": 4, "apr": 4,
	"mei": 5, "may": 5,
	"juni": 6, "june": 6, "jun": 6,
	"juli": 7, "july": 7, "jul": 7,
	"agustus": 8, "august": 8, "agu": 8, "agt": 8, "ags": 8, "aug": 8,
	"september": 9, "sep": 9, "sept": 9,
	"oktober": 10, "october": 10, "okt": 10, "oct": 10,
	"november": 11, "nov": 11, "nopember": 11,
	"desember": 12, "december": 12, "des": 12, "dec": 12,
}

var (
	isoDay       = regexp.MustCompile(`^(\d{4})-(\d{2})-(\d{2})$`)
	singleDay    = regexp.MustCompile(`^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$`)
	dayRange     = regexp.MustCompile(`^(\d{1,2})(?:\s+([a-z]+)\.?)?(?:\s+(\d{4}))?\s*(?:-|–|—|s\.?\s?d\.?|sampai|hingga|to)\s*(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$`)
	leadingDay   = regexp.MustCompile(`^[a-z]+,\s*`)
	registration = regexp.MustCompile(`(?i)pendaftaran|registrasi|registration`)
)

func makeDay(year, month, day string) (time.Time, bool) {
	y, errY := strconv.Atoi(year)
	d, errD := strconv.Atoi(day)
	m, ok := calendarMonths[month]
	if !ok {
		if n, err := strconv.Atoi(month); err == nil && n >= 1 && n <= 12 {
			m, ok = time.Month(n), true
		}
	}
	if errY != nil || errD != nil || !ok {
		return time.Time{}, false
	}
	date := time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
	if date.Day() != d || date.Month() != m || date.Year() != y {
		return time.Time{}, false // e.g. 31 Februari
	}
	return date, true
}

// parseDayRange reads the Indonesian and English date forms used in competition timelines,
// e.g. "15 Juni 2025", "Senin, 15 Juni 2025", "16-20 Juni 2025", "28 Juni - 2 Juli 2025".
func parseDayRange(text string) (start, end time.Time, ok bool) {
	value := strings.ToLower(strings.Join(strings.Fields(text), " "))
	value = leadingDay.ReplaceAllString(value, "")
	if m := isoDay.FindStringSubmatch(value); m != nil {
		start, ok = makeDay(m[1], m[2], m[3])
		return start, start, ok
	}
	if m := singleDay.FindStringSubmatch(value); m != nil {
		start, ok = makeDay(m[3], m[2], m[1])
		return start, start, ok
	}
	m := dayRange.FindStringSubmatch(value)
	if m == nil {
		return time.Time{}, time.Time{}, false
	}
	end, ok = makeDay(m[6], m[5], m[4])
	if !ok {
		return time.Time{}, time.Time{}, false
	}
	month, year := m[2], m[3]
	if month == "" {
		month = m[5]
	}
	if year == "" {
		year = m[6]
	}
	start, ok = makeDay(year, month, m[1])
	if !ok {
		return time.Time{}, time.Time{}, false
	}
	if m[2] != "" && m[3] == "" && start.Month() > end.Month() {
		start = start.AddDate(-1, 0, 0) // "28 Desember - 3 Januari 2026"
	}
	if start.After(end) || end.Sub(start) > 400*24*time.Hour {
		return time.Time{}, time.Time{}, false
	}
	return start, end, true
}

// competitionEvents lists the dates present in a competition's data, in Asia/Jakarta days.
func competitionEvents(c Competition) (events, undated []CalendarEvent) {
	day := func(t time.Time) string { return t.Format("2006-01-02") }
	if c.RegistrationStart != "" {
		if start, _, ok := parseDayRange(c.RegistrationStart); ok {
			events = append(events, CalendarEvent{Kind: "registration_start", Title: "Pendaftaran dibuka", Start: day(start), End: day(start)})
		}
	}
	deadline := CalendarEvent{Kind: "registration_deadline", Title: "Batas pendaftaran"}
	if at, err := time.Parse(time.RFC3339, c.DeadlineAt); err == nil {
		local := at.In(calendarZone)
		deadline.Start, deadline.End, deadline.Time = day(local), day(local), local.Format("15:04")
	} else if start, _, ok := parseDayRange(c.RegistrationDeadline); ok {
		deadline.Start, deadline.End = day(start), day(start)
	} else if parsed, err := time.Parse("2 January 2006", c.DeadlineLong); err == nil {
		deadline.Start, deadline.End = day(parsed), day(parsed)
	}
	if deadline.Start != "" {
		events = append(events, deadline)
	}
	for _, entry := range c.Timeline {
		title := strings.TrimSpace(entry["title"])
		if title == "" {
			title = "Agenda lomba"
		}
		start, end, ok := parseDayRange(entry["date"])
		if !ok {
			if text := strings.TrimSpace(entry["date"]); text != "" || title != "" {
				undated = append(undated, CalendarEvent{Kind: "timeline", Title: title, Label: text})
			}
			continue
		}
		event := CalendarEvent{Kind: "timeline", Title: title, Start: day(start), End: day(end)}
		// The timeline often repeats the registration deadline already shown above.
		if deadline.Start != "" && event.Start == deadline.Start && event.End == deadline.End && registration.MatchString(title) {
			continue
		}
		duplicate := false
		for _, existing := range events {
			if existing.Start == event.Start && existing.End == event.End && strings.EqualFold(existing.Title, event.Title) {
				duplicate = true
			}
		}
		if !duplicate {
			events = append(events, event)
		}
	}
	sort.SliceStable(events, func(i, j int) bool {
		if events[i].Start != events[j].Start {
			return events[i].Start < events[j].Start
		}
		return events[i].End < events[j].End
	})
	if events == nil {
		events = []CalendarEvent{}
	}
	if undated == nil {
		undated = []CalendarEvent{}
	}
	return events, undated
}

// clashable reports whether an event occupies the participant: the opening of registration does not.
func clashable(e CalendarEvent) bool {
	return e.Start != "" && e.Kind != "registration_start"
}

// findClashes compares the events of different competitions. Days are inclusive, so an event
// ending on the 10th and one starting on the 11th do not clash. Undated entries never clash.
func findClashes(items []CalendarItem) []CalendarClash {
	clashes := []CalendarClash{}
	for i := 0; i < len(items); i++ {
		for j := i + 1; j < len(items); j++ {
			clashes = append(clashes, clashesBetween(items[i], items[j])...)
		}
	}
	return clashes
}

func clashesBetween(a, b CalendarItem) []CalendarClash {
	result := []CalendarClash{}
	if a.CompetitionID == b.CompetitionID {
		return result
	}
	for _, x := range a.Events {
		for _, y := range b.Events {
			if !clashable(x) || !clashable(y) || x.Start > y.End || y.Start > x.End {
				continue
			}
			start, end := x.Start, x.End
			if y.Start > start {
				start = y.Start
			}
			if y.End < end {
				end = y.End
			}
			result = append(result, CalendarClash{
				First:  ClashSide{a.CompetitionID, a.Title, x.Title, x.Start, x.End},
				Second: ClashSide{b.CompetitionID, b.Title, y.Title, y.Start, y.End},
				Start:  start, End: end,
			})
		}
	}
	return result
}

func resolveCompetition(r Repo, id string) (Competition, bool, error) {
	if published, ok, err := r.Published(id); err != nil || ok {
		if err != nil {
			return Competition{}, false, err
		}
		return publishedCompetition(published), true, nil
	}
	c, ok := getCompetition(id)
	return c, ok, nil
}

func calendarItem(r Repo, id string) (CalendarItem, error) {
	c, ok, err := resolveCompetition(r, id)
	if err != nil {
		return CalendarItem{}, err
	}
	item := CalendarItem{CompetitionID: id, Title: id, Missing: !ok, Events: []CalendarEvent{}, Undated: []CalendarEvent{}}
	if ok {
		item.Title, item.Organizer = c.Title, c.Organizer
		item.Events, item.Undated = competitionEvents(c)
	}
	item.DatesKnown = len(item.Events) > 0
	return item, nil
}

// buildCalendar combines the competitions a user registered for with those of their teams.
func buildCalendar(r Repo, userID string) (CalendarView, error) {
	view := CalendarView{Timezone: "Asia/Jakarta", Items: []CalendarItem{}, Clashes: []CalendarClash{}}
	registered, err := r.Registrations(userID)
	if err != nil {
		return view, err
	}
	teams, err := r.TeamsOf(userID)
	if err != nil {
		return view, err
	}
	sort.Slice(teams, func(i, j int) bool { return teams[i].ID < teams[j].ID })
	index := map[string]int{}
	add := func(id, source, team string) error {
		if at, ok := index[id]; ok {
			if view.Items[at].Source != source {
				view.Items[at].Source = "both"
			}
			if team != "" {
				view.Items[at].TeamName = team
			}
			return nil
		}
		item, err := calendarItem(r, id)
		if err != nil {
			return err
		}
		item.Source, item.TeamName = source, team
		index[id] = len(view.Items)
		view.Items = append(view.Items, item)
		return nil
	}
	for _, id := range registered {
		if err = add(id, "manual", ""); err != nil {
			return view, err
		}
	}
	for _, team := range teams {
		if err = add(team.CompetitionID, "team", team.Name); err != nil {
			return view, err
		}
	}
	sort.SliceStable(view.Items, func(i, j int) bool {
		a, b := view.Items[i], view.Items[j]
		if a.DatesKnown != b.DatesKnown {
			return a.DatesKnown
		}
		if a.DatesKnown && a.Events[0].Start != b.Events[0].Start {
			return a.Events[0].Start < b.Events[0].Start
		}
		return a.Title < b.Title
	})
	view.Clashes = findClashes(view.Items)
	return view, nil
}

func (w *Workspace) getCalendar(c *gin.Context) {
	var view CalendarView
	if w.read(c, func(r Repo) (err error) {
		view, err = buildCalendar(r, c.GetString("userID"))
		return err
	}) {
		c.JSON(http.StatusOK, view)
	}
}

// addToCalendar never answers 409 for a clash: without confirm it reports the clashes and
// saves nothing; with confirm it saves and still returns them.
func (w *Workspace) addToCalendar(c *gin.Context) {
	var input struct {
		CompetitionID string `json:"competitionId"`
		Confirm       bool   `json:"confirm"`
	}
	if c.ShouldBindJSON(&input) != nil || strings.TrimSpace(input.CompetitionID) == "" || len(input.CompetitionID) > 200 {
		fail(c, http.StatusBadRequest, "competitionId is required")
		return
	}
	userID := c.GetString("userID")
	var view CalendarView
	clashes := []CalendarClash{}
	saved := false
	if !w.write(c, "The calendar could not be saved. Please retry.", func(r Repo) error {
		if _, ok, err := resolveCompetition(r, input.CompetitionID); err != nil {
			return err
		} else if !ok {
			return reject(http.StatusNotFound, "Competition not found")
		}
		current, err := buildCalendar(r, userID)
		if err != nil {
			return err
		}
		candidate, err := calendarItem(r, input.CompetitionID)
		if err != nil {
			return err
		}
		for _, item := range current.Items {
			clashes = append(clashes, clashesBetween(candidate, item)...)
		}
		if len(clashes) > 0 && !input.Confirm {
			view = current
			return nil
		}
		if err = r.SetRegistration(userID, input.CompetitionID, true); err != nil {
			return err
		}
		saved = true
		view, err = buildCalendar(r, userID)
		return err
	}) {
		return
	}
	c.JSON(http.StatusOK, gin.H{"saved": saved, "needsConfirmation": !saved, "clashes": clashes, "calendar": view})
}

func (w *Workspace) removeFromCalendar(c *gin.Context) {
	userID, id := c.GetString("userID"), c.Param("competitionId")
	var view CalendarView
	if !w.write(c, "The calendar could not be saved. Please retry.", func(r Repo) (err error) {
		if err = r.SetRegistration(userID, id, false); err != nil {
			return err
		}
		view, err = buildCalendar(r, userID)
		return err
	}) {
		return
	}
	stillListed := false
	for _, item := range view.Items {
		stillListed = stillListed || item.CompetitionID == id
	}
	// A competition the user joined through a team stays on the calendar while they are a member.
	c.JSON(http.StatusOK, gin.H{"removed": true, "stillListedByTeam": stillListed, "calendar": view})
}

func icsText(value string) string {
	return strings.NewReplacer(`\`, `\\`, ";", `\;`, ",", `\,`, "\r\n", `\n`, "\n", `\n`, "\r", `\n`).Replace(value)
}

// icsFold splits content lines longer than 75 octets without breaking UTF-8 sequences.
func icsFold(line string) string {
	var out strings.Builder
	width := 0
	for _, r := range line {
		size := len(string(r))
		if width+size > 75 {
			out.WriteString("\r\n ")
			width = 1
		}
		out.WriteRune(r)
		width += size
	}
	return out.String() + "\r\n"
}

func calendarICS(view CalendarView, now time.Time) string {
	var out strings.Builder
	write := func(line string) { out.WriteString(icsFold(line)) }
	write("BEGIN:VCALENDAR")
	write("VERSION:2.0")
	write("PRODID:-//LombaLomba//Kalender Saya//ID")
	write("CALSCALE:GREGORIAN")
	write("X-WR-CALNAME:Kalender Lomba Saya")
	write("X-WR-TIMEZONE:Asia/Jakarta")
	stamp := now.UTC().Format("20060102T150405Z")
	for _, item := range view.Items {
		for index, event := range item.Events {
			start, err := time.Parse("2006-01-02", event.Start)
			if err != nil {
				continue
			}
			end, err := time.Parse("2006-01-02", event.End)
			if err != nil {
				end = start
			}
			digest := sha256.Sum256([]byte(fmt.Sprintf("%s|%s|%d|%s|%s", item.CompetitionID, event.Kind, index, event.Start, event.End)))
			summary := event.Title + " — " + item.Title
			description := "Tanggal dari data lomba di LombaLomba."
			if event.Time != "" {
				description = "Pukul " + event.Time + " WIB. " + description
			}
			write("BEGIN:VEVENT")
			write("UID:" + hex.EncodeToString(digest[:12]) + "@lombalomba")
			write("DTSTAMP:" + stamp)
			write("DTSTART;VALUE=DATE:" + start.Format("20060102"))
			write("DTEND;VALUE=DATE:" + end.AddDate(0, 0, 1).Format("20060102"))
			write("SUMMARY:" + icsText(summary))
			write("DESCRIPTION:" + icsText(description))
			write("TRANSP:TRANSPARENT")
			write("END:VEVENT")
		}
	}
	write("END:VCALENDAR")
	return out.String()
}

func (w *Workspace) calendarFile(c *gin.Context) {
	var view CalendarView
	if !w.read(c, func(r Repo) (err error) {
		view, err = buildCalendar(r, c.GetString("userID"))
		return err
	}) {
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Header("Content-Disposition", `attachment; filename="kalender-lomba-saya.ics"`)
	c.Data(http.StatusOK, "text/calendar; charset=utf-8", []byte(calendarICS(view, time.Now())))
}
