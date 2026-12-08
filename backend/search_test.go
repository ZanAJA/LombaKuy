package main

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func testCatalog() []Competition {
	future := time.Now().AddDate(0, 0, 5).Format("2006-01-02")
	far := time.Now().AddDate(0, 3, 0).Format("2006-01-02")
	return []Competition{
		{ID: "uiux", Title: "UI/UX Design Challenge", Category: "Design", Themes: []string{"Figma", "Aplikasi"}, Format: "Pengumpulan daring", Fee: "Gratis", TeamMin: 1, TeamMax: 3, RegistrationDeadline: future, RegistrationState: "open"},
		{ID: "bplan", Title: "National Business Plan Competition", Category: "Business", Format: "Final luring di Jakarta", Fee: "Rp25.000 per tim", TeamMin: 2, TeamMax: 3, RegistrationDeadline: far, RegistrationState: "unknown"},
		{ID: "essay", Title: "Lomba Esai Lingkungan", Category: "Essay", Themes: []string{"Lingkungan"}, Format: "Belum diketahui", Fee: "Tidak tercantum di sumber", TeamMin: 1, TeamMax: 1, RequirementsList: []string{"Mahasiswa aktif semester 1-6"}, RegistrationDeadline: far, RegistrationState: "closed"},
		{ID: "photo", Title: "Lomba Foto Storytelling", Category: "Design", Themes: []string{"Fotografi"}, Format: "Final luring", Fee: "Gratis", RegistrationState: "unknown"},
	}
}

func ids(results []searchResult) []string {
	out := []string{}
	for _, r := range results {
		out = append(out, r.Competition.ID)
	}
	return out
}

func TestSearchUnderstandsIntentAndSynonyms(test *testing.T) {
	now := time.Now()
	cases := []struct {
		query, first string
		absent       []string
	}{
		{"lomba ui/ux online gratis", "uiux", []string{"bplan", "photo"}},
		{"desain", "uiux", []string{"bplan"}},
		{"business plan", "bplan", []string{"uiux"}},
		{"karya tulis lingkungan buat semester 3", "essay", nil},
		{"yang masih buka minggu ini", "uiux", []string{"essay", "bplan"}},
		{"fotografi", "photo", []string{"essay"}},
		{"lomba individu", "uiux", []string{"bplan"}},
	}
	for _, item := range cases {
		results, labels := searchCatalog(testCatalog(), item.query, now, nil)
		got := ids(results)
		if len(got) == 0 || got[0] != item.first {
			test.Fatalf("%q: got %v, labels %v", item.query, got, labels)
		}
		for _, id := range item.absent {
			for _, g := range got {
				if g == id {
					test.Fatalf("%q should exclude %s: %v", item.query, id, got)
				}
			}
		}
		if len(results[0].Reasons) == 0 {
			test.Fatalf("%q: no reasons", item.query)
		}
	}
	_, labels := searchCatalog(testCatalog(), "lomba ui/ux online gratis semester 3", now, nil)
	want := "Online Gratis Semester 3 Desain"
	if strings.Join(labels, " ") != want {
		test.Fatalf("labels %v", labels)
	}
	if results, _ := searchCatalog(testCatalog(), "zzzz", now, nil); len(results) != 0 {
		test.Fatalf("nonsense matched %v", ids(results))
	}
}

func TestSearchBlendsMeaning(test *testing.T) {
	// "merancang tampilan aplikasi" shares no keyword with "UI/UX" but means the same.
	semantic := map[string]float64{"uiux": 0.82, "bplan": 0.41, "essay": 0.38, "photo": 0.55}
	results, _ := searchCatalog(testCatalog(), "merancang tampilan", time.Now(), semantic)
	if got := ids(results); len(got) == 0 || got[0] != "uiux" {
		test.Fatalf("semantic ranking wrong: %v", got)
	}
	for _, r := range results {
		if r.Competition.ID == "bplan" {
			test.Fatal("weak semantic match should be dropped")
		}
	}
}

func TestSearchEndpointWithEmbeddings(test *testing.T) {
	test.Setenv("AI_PROVIDER", "gemini")
	test.Setenv("GEMINI_API_KEY", "test")
	calls := 0
	original := embedTexts
	embedTexts = func(_ context.Context, texts []string, query bool) ([][]float32, error) {
		calls++
		out := [][]float32{}
		for _, text := range texts {
			if query || strings.Contains(strings.ToLower(text), "poster") {
				out = append(out, []float32{1, 0})
			} else {
				out = append(out, []float32{0, 1})
			}
		}
		return out, nil
	}
	defer func() { embedTexts = original }()
	_, router := setupWorkspace(test)
	competitions = append(competitions, Competition{ID: "poster", Title: "Lomba Poster Nasional", Category: "Design"}, Competition{ID: "debat", Title: "Debat Hukum", Category: "Social"})
	client := &testClient{router: router}
	response := client.request("GET", "/api/search?q=karya+visual+cetak", nil)
	requireStatus(test, response, 200)
	var body struct {
		Mode    string         `json:"mode"`
		Results []searchResult `json:"results"`
	}
	_ = json.Unmarshal(response.Body.Bytes(), &body)
	if body.Mode != "semantic" || len(body.Results) == 0 || body.Results[0].Competition.ID != "poster" {
		test.Fatalf("unexpected: %s", response.Body.String())
	}
	before := calls
	requireStatus(test, client.request("GET", "/api/search?q=karya+visual+cetak", nil), 200)
	if calls != before {
		test.Fatalf("embeddings were not cached: %d calls after %d", calls, before)
	}
	requireStatus(test, client.request("GET", "/api/search?q="+strings.Repeat("a", 201), nil), 400)
}

func TestSearchEndpointKeywordOnly(test *testing.T) {
	test.Setenv("GEMINI_API_KEY", "")
	test.Setenv("OPENAI_API_KEY", "")
	_, router := setupWorkspace(test)
	competitions = append(competitions, Competition{ID: "sni-poster-itb-2026", Title: "Kompetisi Poster Standardisasi", Category: "Design", Fee: "Gratis"})
	response := (&testClient{router: router}).request("GET", "/api/search?q=poster+gratis", nil)
	requireStatus(test, response, 200)
	if !strings.Contains(response.Body.String(), `"mode":"keyword"`) || !strings.Contains(response.Body.String(), "sni-poster-itb-2026") {
		test.Fatalf("keyword search failed: %s", response.Body.String())
	}
}

func TestDuplicateDetection(test *testing.T) {
	catalog := []Competition{
		{ID: "nbpc-2026", Title: "National Business Plan Competition 2026", Organizer: "Himpunan Mahasiswa Manajemen UNY", OfficialLink: "https://instagram.com/p/abc123/", RegistrationDeadline: "2026-12-20", DeadlineLong: "20 December 2026"},
		{ID: "foto", Title: "Lomba Foto Storytelling IISIP 2025", Organizer: "IISIP Jakarta", OfficialLink: "https://linktr.ee", DeadlineLong: "1 March 2025"},
	}
	likely := findDuplicates(duplicateInput{Title: "NATIONAL BUSINESS PLAN COMPETITION (NBPC) 2026", Organizer: "HIMA Manajemen UNY", Deadline: "2026-12-20"}, catalog, nil, false)
	if len(likely) != 1 || likely[0].ID != "nbpc-2026" || likely[0].Level != "likely" {
		test.Fatalf("expected likely duplicate: %+v", likely)
	}
	sameLink := findDuplicates(duplicateInput{Title: "Kompetisi bisnis", SourceURL: "https://www.instagram.com/p/abc123"}, catalog, nil, false)
	if len(sameLink) != 1 || !strings.Contains(strings.Join(sameLink[0].Reasons, ","), "Link resmi sama") {
		test.Fatalf("same link not detected: %+v", sameLink)
	}
	// A bare link-in-bio host is not evidence, and next year's edition is not a duplicate.
	if got := findDuplicates(duplicateInput{Title: "Lomba Esai Hukum", SourceURL: "https://linktr.ee/"}, catalog, nil, false); len(got) != 0 {
		test.Fatalf("bare share host matched: %+v", got)
	}
	if got := findDuplicates(duplicateInput{Title: "Lomba Foto Storytelling IISIP 2026", Organizer: "IISIP Jakarta", Deadline: "2026-03-01"}, catalog, nil, false); len(got) != 0 && got[0].Level == "likely" {
		test.Fatalf("new edition flagged as likely duplicate: %+v", got)
	}
	// Pending drafts of other people are reported without their id, unless an admin asks.
	pending := []CompetitionDraft{{ID: "d1", DraftRevision: DraftRevision{DraftFields: DraftFields{Title: "Hackathon Kampus Hijau", Organizer: "BEM UI", Deadline: "2026-12-30"}}}}
	hidden := findDuplicates(duplicateInput{Title: "Hackathon Kampus Hijau", Organizer: "BEM UI", Deadline: "2026-12-30"}, nil, pending, false)
	if len(hidden) != 1 || hidden[0].ID != "" || hidden[0].Status != "pending" {
		test.Fatalf("pending leak: %+v", hidden)
	}
	if shown := findDuplicates(duplicateInput{Title: "Hackathon Kampus Hijau", Organizer: "BEM UI"}, nil, pending, true); len(shown) != 1 || shown[0].ID != "d1" {
		test.Fatalf("admin should see the draft: %+v", shown)
	}
	if got := findDuplicates(duplicateInput{ExcludeID: "nbpc-2026", Title: "National Business Plan Competition 2026"}, catalog, nil, false); len(got) != 0 {
		test.Fatalf("exclude ignored: %+v", got)
	}
}

func TestDuplicateEndpointNeedsLogin(test *testing.T) {
	_, router := setupWorkspace(test)
	competitions = append(competitions, Competition{ID: "nbpc-2026", Title: "National Business Plan Competition 2026"})
	requireStatus(test, (&testClient{router: router}).request("POST", "/api/competitions/duplicates", map[string]string{"title": "x"}), 401)
	client, _ := registerClient(test, router, "Uploader", "Campus A", false)
	response := client.request("POST", "/api/competitions/duplicates", map[string]string{"title": "National Business Plan Competition 2026"})
	requireStatus(test, response, 200)
	if !strings.Contains(response.Body.String(), "nbpc-2026") {
		test.Fatalf("catalog duplicate missing: %s", response.Body.String())
	}
}

func TestPostgresSearchAndDuplicates(test *testing.T) {
	dsn, _ := postgresSchema(test)
	test.Setenv("AI_PROVIDER", "gemini")
	test.Setenv("GEMINI_API_KEY", "test")
	original := embedTexts
	calls := 0
	embedTexts = func(_ context.Context, texts []string, query bool) ([][]float32, error) {
		calls++
		out := [][]float32{}
		for range texts {
			out = append(out, []float32{0.6, 0.8})
		}
		return out, nil
	}
	defer func() { embedTexts = original }()
	embeddingCache.Lock()
	embeddingCache.items = map[string][]float32{} // other tests may have cached the same texts
	embeddingCache.Unlock()
	workspace, router := postgresWorkspace(test, dsn)
	competitions = append(competitions, Competition{ID: "nbpc-2026", Title: "National Business Plan Competition 2026", Category: "Business"})
	client, _ := registerClient(test, router, "Uploader", "Campus A", false)
	requireStatus(test, client.request("GET", "/api/search?q=bisnis", nil), 200)
	// A fresh process cache must reuse the vectors stored in PostgreSQL.
	embeddingCache.Lock()
	embeddingCache.items = map[string][]float32{}
	embeddingCache.Unlock()
	before := calls
	response := client.request("GET", "/api/search?q=bisnis", nil)
	requireStatus(test, response, 200)
	if calls != before || !strings.Contains(response.Body.String(), "nbpc-2026") {
		test.Fatalf("stored embeddings unused (%d→%d): %s", before, calls, response.Body.String())
	}
	_ = workspace
	duplicates := client.request("POST", "/api/competitions/duplicates", map[string]string{"title": "NBPC National Business Plan Competition 2026"})
	requireStatus(test, duplicates, 200)
	if !strings.Contains(duplicates.Body.String(), "nbpc-2026") {
		test.Fatalf("duplicate missing: %s", duplicates.Body.String())
	}
}
