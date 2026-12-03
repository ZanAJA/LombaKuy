package main

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestParseDayRange(t *testing.T) {
	cases := []struct{ text, start, end string }{
		{"15 Juni 2025", "2025-06-15", "2025-06-15"},
		{"Senin, 15 juni 2025", "2025-06-15", "2025-06-15"},
		{"2026-10-28", "2026-10-28", "2026-10-28"},
		{"16-20 Juni 2025", "2025-06-16", "2025-06-20"},
		{"16 – 20 Agustus 2026", "2026-08-16", "2026-08-20"},
		{"28 Juni - 2 Juli 2025", "2025-06-28", "2025-07-02"},
		{"28 Desember - 3 Januari 2026", "2025-12-28", "2026-01-03"},
		{"30 Nov 2025 s.d. 2 Des 2025", "2025-11-30", "2025-12-02"},
		{"9 November 2026", "2026-11-09", "2026-11-09"},
	}
	for _, c := range cases {
		start, end, ok := parseDayRange(c.text)
		if !ok || start.Format("2006-01-02") != c.start || end.Format("2006-01-02") != c.end {
			t.Errorf("%q: got %v %v %v, want %s..%s", c.text, start, end, ok, c.start, c.end)
		}
	}
	for _, text := range []string{"", "TBA", "Akan diumumkan", "31 Februari 2026", "Juni 2025", "20-10 Juni 2025"} {
		if _, _, ok := parseDayRange(text); ok {
			t.Errorf("%q must stay undated", text)
		}
	}
}

func TestCompetitionEventsUseJakartaDaysAndInventNothing(t *testing.T) {
	// 23:30 UTC on 9 November is 06:30 WIB on 10 November.
	events, undated := competitionEvents(Competition{RegistrationStart: "2026-10-16", DeadlineAt: "2026-11-09T23:30:00Z", RegistrationDeadline: "2026-11-09"})
	if len(events) != 2 || len(undated) != 0 {
		t.Fatalf("events %+v undated %+v", events, undated)
	}
	if events[1].Kind != "registration_deadline" || events[1].Start != "2026-11-10" || events[1].Time != "06:30" {
		t.Fatalf("deadline not in Asia/Jakarta: %+v", events[1])
	}
	events, _ = competitionEvents(Competition{DeadlineAt: "2026-11-09T16:00:00+07:00"})
	if events[0].Start != "2026-11-09" || events[0].Time != "16:00" {
		t.Fatalf("WIB deadline changed day: %+v", events[0])
	}

	// The timeline repeats the registration deadline: it is shown once.
	events, _ = competitionEvents(Competition{DeadlineLong: "15 June 2025", Timeline: []map[string]string{
		{"date": "15 Juni 2025", "title": "Batas pendaftaran"}, {"date": "16 Juni 2025", "title": "Pengumpulan karya"},
	}})
	if len(events) != 2 || events[0].Kind != "registration_deadline" || events[1].Title != "Pengumpulan karya" {
		t.Fatalf("duplicate deadline not removed: %+v", events)
	}

	// No dates: nothing is made up, the original text is kept as undated.
	events, undated = competitionEvents(Competition{Timeline: []map[string]string{{"date": "Akan diumumkan", "title": "Final"}}})
	if len(events) != 0 || len(undated) != 1 || undated[0].Label != "Akan diumumkan" {
		t.Fatalf("unknown date handled wrongly: %+v %+v", events, undated)
	}
}

func TestFindClashes(t *testing.T) {
	item := func(id string, events ...CalendarEvent) CalendarItem {
		return CalendarItem{CompetitionID: id, Title: id, Events: events}
	}
	span := func(kind, start, end string) CalendarEvent {
		return CalendarEvent{Kind: kind, Title: kind, Start: start, End: end}
	}
	overlap := findClashes([]CalendarItem{
		item("a", span("timeline", "2026-08-10", "2026-08-12")),
		item("b", span("timeline", "2026-08-12", "2026-08-14")),
	})
	if len(overlap) != 1 || overlap[0].Start != "2026-08-12" || overlap[0].End != "2026-08-12" {
		t.Fatalf("overlap: %+v", overlap)
	}
	if adjacent := findClashes([]CalendarItem{
		item("a", span("timeline", "2026-08-10", "2026-08-12")),
		item("b", span("timeline", "2026-08-13", "2026-08-14")),
	}); len(adjacent) != 0 {
		t.Fatalf("adjacent days must not clash: %+v", adjacent)
	}
	if opening := findClashes([]CalendarItem{
		item("a", span("registration_start", "2026-08-10", "2026-08-10")),
		item("b", span("timeline", "2026-08-10", "2026-08-10")),
	}); len(opening) != 0 {
		t.Fatalf("registration opening must not clash: %+v", opening)
	}
	if unknown := findClashes([]CalendarItem{
		{CompetitionID: "a", Undated: []CalendarEvent{{Kind: "timeline", Title: "Final", Label: "TBA"}}},
		item("b", span("timeline", "2026-08-10", "2026-08-10")),
	}); len(unknown) != 0 {
		t.Fatalf("undated entries must not clash: %+v", unknown)
	}
	if same := findClashes([]CalendarItem{item("a", span("timeline", "2026-08-10", "2026-08-10"), span("registration_deadline", "2026-08-10", "2026-08-10"))}); len(same) != 0 {
		t.Fatalf("a competition does not clash with itself: %+v", same)
	}
}

func TestCalendarICS(t *testing.T) {
	text := calendarICS(CalendarView{Items: []CalendarItem{{CompetitionID: "a", Title: "Lomba; Esai, Nasional", Events: []CalendarEvent{
		{Kind: "timeline", Title: "Final", Start: "2026-08-10", End: "2026-08-12"},
	}}}}, time.Date(2026, 12, 3, 0, 0, 0, 0, time.UTC))
	for _, want := range []string{"BEGIN:VCALENDAR\r\n", "DTSTART;VALUE=DATE:20260810\r\n", "DTEND;VALUE=DATE:20260813\r\n", `SUMMARY:Final — Lomba\; Esai\, Nasional`, "END:VCALENDAR\r\n"} {
		if !strings.Contains(text, want) {
			t.Fatalf("missing %q in\n%s", want, text)
		}
	}
	for _, line := range strings.Split(text, "\r\n") {
		if len(line) > 75 {
			t.Fatalf("unfolded line: %q", line)
		}
	}
}

// addCalendarFixtures adds dated test-only competitions; the real catalog is never changed.
func addCalendarFixtures() {
	for i := range competitions {
		if competitions[i].ID == "cross" {
			competitions[i].RegistrationDeadline = "2026-08-20"
		}
	}
	competitions = append(competitions,
		Competition{ID: "dated-a", Title: "Dated A", UniversityPolicy: "unknown", Timeline: []map[string]string{{"date": "10-12 Agustus 2026", "title": "Final"}}},
		Competition{ID: "dated-b", Title: "Dated B", UniversityPolicy: "unknown", Timeline: []map[string]string{{"date": "12 Agustus 2026", "title": "Babak final"}}},
		Competition{ID: "adjacent", Title: "Adjacent", UniversityPolicy: "unknown", Timeline: []map[string]string{{"date": "13 Agustus 2026", "title": "Presentasi"}}},
		Competition{ID: "undated", Title: "Undated", UniversityPolicy: "unknown", Timeline: []map[string]string{{"date": "Akan diumumkan", "title": "Final"}}},
	)
}

type calendarReply struct {
	Saved             bool            `json:"saved"`
	NeedsConfirmation bool            `json:"needsConfirmation"`
	StillListedByTeam bool            `json:"stillListedByTeam"`
	Clashes           []CalendarClash `json:"clashes"`
	Calendar          CalendarView    `json:"calendar"`
}

func decodeCalendar(t *testing.T, body []byte) calendarReply {
	t.Helper()
	var reply calendarReply
	if err := json.Unmarshal(body, &reply); err != nil {
		t.Fatal(err)
	}
	return reply
}

func calendarIDs(view CalendarView) map[string]CalendarItem {
	result := map[string]CalendarItem{}
	for _, item := range view.Items {
		result[item.CompetitionID] = item
	}
	return result
}

// exerciseCalendar runs the same HTTP flow against the file store and PostgreSQL.
func exerciseCalendar(t *testing.T, router *gin.Engine) {
	alice, _ := registerClient(t, router, "calendar-alice", "Campus A", false)
	bob, _ := registerClient(t, router, "calendar-bob", "Campus A", false)

	requireStatus(t, (&testClient{router: router}).request("GET", "/api/calendar", nil), 401)
	response := alice.request("GET", "/api/calendar", nil)
	requireStatus(t, response, 200)
	var view CalendarView
	_ = json.Unmarshal(response.Body.Bytes(), &view)
	if len(view.Items) != 0 || view.Timezone != "Asia/Jakarta" {
		t.Fatalf("new calendar not empty: %s", response.Body.String())
	}

	reply := decodeCalendar(t, alice.request("POST", "/api/calendar", gin.H{"competitionId": "dated-a"}).Body.Bytes())
	if !reply.Saved || len(reply.Clashes) != 0 {
		t.Fatalf("first registration: %+v", reply)
	}
	response = alice.request("POST", "/api/calendar", gin.H{"competitionId": "dated-b"})
	requireStatus(t, response, 200)
	reply = decodeCalendar(t, response.Body.Bytes())
	if reply.Saved || !reply.NeedsConfirmation || len(reply.Clashes) != 1 || reply.Clashes[0].Start != "2026-08-12" {
		t.Fatalf("clash must be reported before saving: %s", response.Body.String())
	}
	if _, saved := calendarIDs(reply.Calendar)["dated-b"]; saved {
		t.Fatal("unconfirmed clash was saved")
	}
	reply = decodeCalendar(t, alice.request("POST", "/api/calendar", gin.H{"competitionId": "adjacent"}).Body.Bytes())
	if !reply.Saved || len(reply.Clashes) != 0 {
		t.Fatalf("adjacent day reported as clash: %+v", reply)
	}
	reply = decodeCalendar(t, alice.request("POST", "/api/calendar", gin.H{"competitionId": "dated-b", "confirm": true}).Body.Bytes())
	if !reply.Saved || len(reply.Clashes) != 1 || len(reply.Calendar.Clashes) != 1 {
		t.Fatalf("confirmed clash: %+v", reply)
	}
	reply = decodeCalendar(t, alice.request("POST", "/api/calendar", gin.H{"competitionId": "undated"}).Body.Bytes())
	if item := calendarIDs(reply.Calendar)["undated"]; !reply.Saved || item.DatesKnown || len(item.Events) != 0 || len(item.Undated) != 1 {
		t.Fatalf("undated competition: %+v", item)
	}
	requireStatus(t, alice.request("POST", "/api/calendar", gin.H{"competitionId": "never-listed"}), 404)
	requireStatus(t, alice.request("POST", "/api/calendar", gin.H{}), 400)

	// A team membership puts the competition on the calendar without a manual mark.
	createTestTeam(t, alice, "cross")
	response = alice.request("GET", "/api/calendar", nil)
	_ = json.Unmarshal(response.Body.Bytes(), &view)
	if item := calendarIDs(view)["cross"]; item.Source != "team" || item.Events[0].Start != "2026-08-20" {
		t.Fatalf("team competition missing: %s", response.Body.String())
	}
	requireStatus(t, alice.request("POST", "/api/calendar", gin.H{"competitionId": "cross"}), 200)
	reply = decodeCalendar(t, alice.request("DELETE", "/api/calendar/cross", nil).Body.Bytes())
	if !reply.StillListedByTeam || calendarIDs(reply.Calendar)["cross"].Source != "team" {
		t.Fatalf("team entry must stay: %+v", reply)
	}

	response = alice.request("GET", "/api/calendar.ics", nil)
	requireStatus(t, response, 200)
	if !strings.HasPrefix(response.Header().Get("Content-Type"), "text/calendar") || !strings.Contains(response.Header().Get("Content-Disposition"), "attachment") ||
		!strings.Contains(response.Body.String(), "DTSTART;VALUE=DATE:20260810") || !strings.Contains(response.Body.String(), "DTEND;VALUE=DATE:20260813") {
		t.Fatalf("ics export: %v\n%s", response.Header(), response.Body.String())
	}

	reply = decodeCalendar(t, alice.request("DELETE", "/api/calendar/dated-b", nil).Body.Bytes())
	if len(reply.Calendar.Clashes) != 0 || reply.StillListedByTeam {
		t.Fatalf("removing a competition must clear its clash: %+v", reply.Calendar.Clashes)
	}

	// Calendars are private to their owner.
	response = bob.request("GET", "/api/calendar", nil)
	_ = json.Unmarshal(response.Body.Bytes(), &view)
	if len(view.Items) != 0 {
		t.Fatalf("another user's calendar leaked: %s", response.Body.String())
	}
}

func TestCalendarFileStore(t *testing.T) {
	workspace, router := setupWorkspace(t)
	addCalendarFixtures()
	exerciseCalendar(t, router)
	reopened, err := openWorkspace(workspace.path)
	if err != nil {
		t.Fatal(err)
	}
	for _, ids := range reopened.data.Registrations {
		if strings.Join(ids, ",") == "dated-a,adjacent,undated" {
			return
		}
	}
	t.Fatalf("registrations not persisted: %+v", reopened.data.Registrations)
}

func TestPostgresCalendar(t *testing.T) {
	dsn, db := postgresSchema(t)
	workspace, router := setupWorkspace(t)
	addCalendarFixtures() // before connecting, so the fixtures are synced into competitions
	if err := workspace.connectPostgres(dsn); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(workspace.closeStore)
	exerciseCalendar(t, router)
	data := dump(t, db)
	found := false
	for _, ids := range data.Registrations {
		found = found || strings.Join(ids, ",") == "dated-a,adjacent,undated"
	}
	if !found {
		t.Fatalf("registrations not stored in competition_registrations: %+v", data.Registrations)
	}
	if _, err := db.Exec(context.Background(), "INSERT INTO competition_registrations (user_id, competition_id) SELECT user_id, competition_id FROM competition_registrations LIMIT 1"); err == nil {
		t.Fatal("duplicate registration was accepted")
	}
}
