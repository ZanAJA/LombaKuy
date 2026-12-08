package main

import (
	"math"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/gin-gonic/gin"
)

// Smart search: understands Indonesian/English phrasing ("lomba UI/UX online gratis buat
// semester 3"), expands synonyms, reads intent (status, format, fee, team size, deadline)
// and, when an embedding model is configured, blends in meaning-based similarity.

type searchConcept struct {
	Label    string
	Category string
	Words    []string
	Typed    []string // the words the user actually wrote, which weigh more than synonyms
}

// Concept groups: any word in a group stands for the whole group.
var searchConcepts = []searchConcept{
	{"Desain", "Design", []string{"desain", "design", "ui", "ux", "uiux", "figma", "grafis", "graphic", "ilustrasi", "illustration", "logo", "poster", "infografis", "infographic", "branding", "visual"}, nil},
	{"Teknologi", "Technology", []string{"teknologi", "technology", "tech", "it", "programming", "pemrograman", "coding", "koding", "software", "aplikasi", "app", "apps", "web", "website", "mobile", "hackathon", "hackaton", "data", "ai", "machine", "robotik", "robotic", "iot", "cyber", "keamanan", "security", "startup digital", "game", "informatika"}, nil},
	{"Bisnis", "Business", []string{"bisnis", "business", "plan", "bisnisplan", "startup", "wirausaha", "kewirausahaan", "entrepreneur", "entrepreneurship", "marketing", "pemasaran", "manajemen", "management", "case", "studi kasus", "ekonomi", "keuangan", "finance", "akuntansi"}, nil},
	{"Esai & karya tulis", "Essay", []string{"esai", "essay", "kti", "lkti", "karya tulis", "paper", "menulis", "writing", "artikel", "article", "opini", "jurnal", "cerpen", "puisi", "sastra"}, nil},
	{"Sains & riset", "Science", []string{"sains", "science", "penelitian", "riset", "research", "olimpiade", "olympiad", "matematika", "math", "fisika", "physics", "kimia", "chemistry", "biologi", "biology", "inovasi", "innovation", "lingkungan", "energi"}, nil},
	{"Sosial & debat", "Social", []string{"sosial", "social", "debat", "debate", "pidato", "speech", "public speaking", "mun", "diplomasi", "kebijakan", "policy", "hukum", "law", "komunitas", "community", "pengabdian"}, nil},
	{"Foto & video", "", []string{"foto", "fotografi", "photo", "photography", "video", "videografi", "film", "sinematografi", "short movie", "konten", "content", "vlog", "reels", "dokumenter"}, nil},
	{"Seni", "", []string{"seni", "art", "lukis", "painting", "musik", "music", "tari", "dance", "nyanyi", "menyanyi"}, nil},
}

var searchStopwords = map[string]bool{
	"lomba": true, "lombanya": true, "kompetisi": true, "competition": true, "contest": true, "untuk": true, "buat": true, "bagi": true,
	"yang": true, "dan": true, "atau": true, "di": true, "ke": true, "dari": true, "dengan": true, "mahasiswa": true, "student": true,
	"students": true, "ada": true, "apa": true, "saya": true, "aku": true, "cari": true, "carikan": true, "mau": true, "ingin": true,
	"the": true, "for": true, "a": true, "an": true, "of": true, "and": true, "in": true, "tingkat": true, "nasional": true,
	"national": true, "kuliah": true, "kampus": true, "universitas": true, "university": true, "tolong": true, "dong": true,
	"yg": true, "utk": true, "tahun": true, "ini": true, "itu": true, "bisa": true, "boleh": true, "sih": true, "nih": true,
}

type searchIntent struct {
	Status      string // open
	Format      string // online, offline, hybrid
	Free        bool
	Team        string // solo, team
	WithinDays  int
	Semester    int
	NewStudents bool
}

type searchResult struct {
	Competition Competition `json:"competition"`
	Score       float64     `json:"score"`
	Reasons     []string    `json:"reasons"`
	lexical     float64
	semantic    float64
}

func searchTokens(text string) []string {
	text = strings.ToLower(text)
	text = strings.NewReplacer("ui/ux", "uiux", "ui-ux", "uiux", "ui ux", "uiux", "e-sport", "esport", "b-plan", "bisnisplan", "business plan", "bisnisplan").Replace(text)
	return strings.FieldsFunc(text, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
}

func tokenMatches(query, field string) bool {
	if query == field {
		return true
	}
	// Prefix matches tolerate Indonesian suffixes (desain/desainer, foto/fotografi).
	if len(query) >= 4 && strings.HasPrefix(field, query) {
		return true
	}
	return len(field) >= 4 && len(query) > len(field) && strings.HasPrefix(query, field)
}

func phraseIn(text, phrase string) bool {
	return strings.Contains(" "+strings.Join(searchTokens(text), " ")+" ", " "+strings.Join(searchTokens(phrase), " ")+" ")
}

// parseSearch splits a query into concept groups, free terms and intent.
func parseSearch(raw string) (concepts []searchConcept, terms []string, intent searchIntent, labels []string) {
	tokens := searchTokens(raw)
	joined := " " + strings.Join(tokens, " ") + " "
	used := map[int]bool{}
	mark := func(words ...string) bool {
		found := false
		for i, token := range tokens {
			for _, word := range words {
				if token == word {
					used[i] = true
					found = true
				}
			}
		}
		return found
	}
	if mark("buka", "dibuka", "open", "aktif") {
		mark("masih", "sedang", "yang")
		intent.Status = "open"
		labels = append(labels, "Pendaftaran masih buka")
	}
	switch {
	case mark("online", "daring", "virtual", "remote"):
		intent.Format = "online"
		labels = append(labels, "Online")
	case mark("offline", "luring", "onsite", "tatap"):
		mark("muka")
		intent.Format = "offline"
		labels = append(labels, "Offline")
	case mark("hybrid", "hibrida"):
		intent.Format = "hybrid"
		labels = append(labels, "Hybrid")
	}
	if mark("gratis", "free", "freepass") || strings.Contains(joined, " tanpa biaya ") {
		mark("tanpa", "biaya")
		intent.Free = true
		labels = append(labels, "Gratis")
	}
	if mark("individu", "individual", "perorangan", "sendiri", "solo") {
		intent.Team = "solo"
		labels = append(labels, "Individu")
	} else if mark("tim", "team", "kelompok", "beregu") {
		intent.Team = "team"
		labels = append(labels, "Beregu")
	}
	if strings.Contains(joined, " minggu ini ") || strings.Contains(joined, " pekan ini ") {
		mark("minggu", "pekan", "ini")
		intent.WithinDays = 7
	} else if strings.Contains(joined, " bulan ini ") {
		mark("bulan", "ini")
		intent.WithinDays = 31
	} else if mark("segera", "terdekat", "mepet") || strings.Contains(joined, " deadline dekat ") {
		mark("deadline", "dekat")
		intent.WithinDays = 14
	}
	if intent.WithinDays > 0 {
		labels = append(labels, "Deadline ≤ "+strconv.Itoa(intent.WithinDays)+" hari")
		mark("deadline", "tenggat")
	}
	for i, token := range tokens {
		if (token == "semester" || token == "smt" || token == "sem") && i+1 < len(tokens) {
			if n, err := strconv.Atoi(tokens[i+1]); err == nil && n >= 1 && n <= 14 {
				intent.Semester = n
				used[i], used[i+1] = true, true
				labels = append(labels, "Semester "+tokens[i+1])
			}
		}
	}
	if mark("maba") || strings.Contains(joined, " mahasiswa baru ") {
		mark("baru")
		intent.NewStudents = true
		labels = append(labels, "Mahasiswa baru")
	}
	index := map[string]int{}
	for _, concept := range searchConcepts {
		for _, word := range concept.Words {
			hit := false
			if strings.Contains(word, " ") {
				if strings.Contains(joined, " "+word+" ") {
					for _, part := range strings.Fields(word) {
						mark(part)
					}
					hit = true
				}
			} else {
				hit = mark(word)
			}
			if !hit {
				continue
			}
			at, ok := index[concept.Label]
			if !ok {
				at = len(concepts)
				index[concept.Label] = at
				concept.Typed = nil
				concepts = append(concepts, concept)
			}
			concepts[at].Typed = append(concepts[at].Typed, word)
		}
	}
	for _, concept := range concepts {
		labels = append(labels, concept.Label)
	}
	for i, token := range tokens {
		if used[i] || searchStopwords[token] || len(token) < 2 {
			continue
		}
		if _, err := strconv.Atoi(token); err == nil && len(token) == 4 {
			continue // years add nothing: every item shows one
		}
		terms = append(terms, token)
	}
	for _, term := range terms {
		labels = append(labels, "“"+term+"”")
	}
	return
}

var categoryLabelsID = map[string]string{"Technology": "Teknologi", "Business": "Bisnis", "Design": "Desain", "Science": "Sains", "Social": "Sosial", "Essay": "Esai", "Other": "Lainnya"}

type searchField struct {
	name   string
	text   string
	weight float64
}

func competitionFields(c Competition) []searchField {
	return []searchField{
		{"judul", c.Title, 3},
		{"tema", strings.Join(c.Themes, " "), 2.5},
		{"bidang", c.Category + " " + categoryLabelsID[c.Category] + " " + c.Tag, 2},
		{"ringkasan", c.Tagline + " " + c.Description + " " + c.Deliverables, 1.2},
		{"penyelenggara", c.Organizer, 1.2},
		{"persyaratan", strings.Join(c.RequirementsList, " "), 1},
	}
}

func bestField(fields []searchField, words []string) (float64, string) {
	best, name := 0.0, ""
	for _, field := range fields {
		tokens := searchTokens(field.text)
		for _, word := range words {
			hit := false
			if strings.Contains(word, " ") {
				hit = phraseIn(field.text, word)
			} else {
				for _, token := range tokens {
					if tokenMatches(word, token) {
						hit = true
						break
					}
				}
			}
			if hit && field.weight > best {
				best, name = field.weight, field.name
			}
		}
	}
	return best, name
}

func deadlineOf(c Competition) (time.Time, bool) {
	if c.DeadlineAt != "" {
		if t, err := time.Parse(time.RFC3339, c.DeadlineAt); err == nil {
			return t, true
		}
	}
	if c.RegistrationDeadline != "" {
		if t, err := time.ParseInLocation("2006-01-02", c.RegistrationDeadline, time.FixedZone("WIB", 7*3600)); err == nil {
			return t.Add(24*time.Hour - time.Second), true
		}
	}
	if t, err := time.ParseInLocation("2 January 2006", c.DeadlineLong, time.FixedZone("WIB", 7*3600)); err == nil {
		return t.Add(24*time.Hour - time.Second), true
	}
	return time.Time{}, false
}

var nonZeroFee = []string{"rp", "idr", "000", "ribu", "k "}

// applyIntent drops competitions that clearly contradict the query and explains matches.
// Unknown data never excludes: "Belum diketahui" is not a "no".
func applyIntent(c Competition, intent searchIntent, now time.Time) (keep bool, boost float64, reasons []string) {
	format := strings.ToLower(c.Format)
	fee := strings.ToLower(c.Fee) + " "
	requirements := strings.ToLower(strings.Join(c.RequirementsList, " ") + " " + c.Description)
	if intent.Status == "open" {
		switch c.RegistrationState {
		case "closed":
			return false, 0, nil
		case "open":
			boost += 1
			reasons = append(reasons, "Pendaftaran sedang dibuka")
		case "upcoming":
			reasons = append(reasons, "Pendaftaran segera dibuka")
		}
	}
	if intent.Format != "" {
		online := strings.Contains(format, "online") || strings.Contains(format, "daring") || strings.Contains(format, "virtual")
		offline := strings.Contains(format, "offline") || strings.Contains(format, "luring") || strings.Contains(format, "onsite") || strings.Contains(format, "tatap muka")
		hybrid := strings.Contains(format, "hybrid") || (online && offline)
		has := map[string]bool{"online": online || hybrid, "offline": offline || hybrid, "hybrid": hybrid}[intent.Format]
		// Exclude only when the format clearly says the opposite; vague text is not a "no".
		if !has && (online || offline) {
			return false, 0, nil
		}
		if has {
			boost += 1
			reasons = append(reasons, "Format: "+c.Format)
		}
	}
	if intent.Free && !strings.Contains(fee, "belum") {
		free := strings.Contains(fee, "gratis") || strings.Contains(fee, "free") || strings.TrimSpace(fee) == "0" || strings.Contains(fee, "tanpa biaya")
		paid := false
		for _, marker := range nonZeroFee {
			if strings.Contains(fee, marker) {
				paid = true
			}
		}
		if paid && !free {
			return false, 0, nil
		}
		if free {
			boost += 1
			reasons = append(reasons, "Gratis")
		}
	}
	switch intent.Team {
	case "solo":
		if c.TeamMin > 1 {
			return false, 0, nil
		}
		if c.TeamMin == 1 || c.TeamMax == 1 {
			boost += 1
			reasons = append(reasons, "Bisa ikut sendiri")
		}
	case "team":
		if c.TeamMax == 1 {
			return false, 0, nil
		}
		if c.TeamMax > 1 {
			boost += 1
			reasons = append(reasons, "Beregu "+strconv.Itoa(c.TeamMin)+"–"+strconv.Itoa(c.TeamMax)+" orang")
		}
	}
	if intent.WithinDays > 0 {
		end, ok := deadlineOf(c)
		if ok && (end.Before(now) || end.After(now.AddDate(0, 0, intent.WithinDays))) {
			return false, 0, nil
		}
		if ok {
			boost += 1
			days := int(math.Ceil(end.Sub(now).Hours() / 24))
			reasons = append(reasons, "Deadline "+strconv.Itoa(days)+" hari lagi")
		}
	}
	if intent.Semester > 0 && strings.Contains(requirements, "semester") {
		reasons = append(reasons, "Persyaratan menyebut semester: cek detailnya")
		boost += 0.5
	}
	if intent.NewStudents && (strings.Contains(requirements, "semester 1") || strings.Contains(requirements, "mahasiswa baru") || strings.Contains(requirements, "maba")) {
		reasons = append(reasons, "Terbuka untuk mahasiswa baru")
		boost += 1
	}
	return true, boost, reasons
}

func searchCatalog(items []Competition, raw string, now time.Time, semantic map[string]float64) (results []searchResult, labels []string) {
	concepts, terms, intent, labels := parseSearch(raw)
	wanted := float64(len(concepts) + len(terms))
	// Embedding similarities sit in a narrow band; only the ones close to the best match
	// count, so an unrelated catalog item never ranks just for being "somewhat similar".
	top := 0.0
	for _, score := range semantic {
		top = math.Max(top, score)
	}
	for _, c := range items {
		keep, boost, reasons := applyIntent(c, intent, now)
		if !keep {
			continue
		}
		fields := competitionFields(c)
		lexical, matched := 0.0, 0
		for _, concept := range concepts {
			// The word the user typed counts fully; a synonym or the category alone counts less.
			weight, field := bestField(fields, concept.Typed)
			exact := weight > 0
			if synonym, synonymField := bestField(fields, concept.Words); synonym*0.5 > weight {
				weight, field, exact = synonym*0.5, synonymField, false
			}
			if concept.Category != "" && c.Category == concept.Category && weight < 1.5 {
				weight, field, exact = 1.5, "bidang", false
			}
			if weight > 0 {
				lexical += weight
				matched++
				if exact {
					reasons = append(reasons, "Cocok dengan "+concept.Label+" ("+field+")")
				} else {
					reasons = append(reasons, "Masih terkait "+concept.Label+" ("+field+")")
				}
			}
		}
		for _, term := range terms {
			weight, field := bestField(fields, []string{term})
			if weight > 0 {
				lexical += weight
				matched++
				reasons = append(reasons, "Kata “"+term+"” ada di "+field)
			}
		}
		result := searchResult{Competition: c, lexical: lexical}
		if score, ok := semantic[c.ID]; ok && score >= top-0.08 && score >= 0.6 {
			result.semantic = score
		}
		switch {
		case wanted == 0:
			// Only intent words ("yang masih buka online"): the filter is the answer.
			result.Score = 30 + boost*20
		case matched > 0:
			// Coverage: did every idea in the query match? Strength: in the title, or only in a footnote?
			coverage := float64(matched) / wanted
			strength := lexical / (wanted * 3)
			result.Score = math.Min(100, coverage*45+strength*45+boost*5)
		}
		if result.semantic > 0 {
			meaning := math.Max(0, math.Min(1, (result.semantic-0.55)/0.25)) * 100
			if result.Score == 0 {
				result.Score = meaning * 0.8
			} else {
				result.Score = result.Score*0.6 + meaning*0.4
			}
			if meaning >= 40 {
				reasons = append(reasons, "Maknanya mirip dengan pencarian Anda")
			}
		}
		if result.Score < 15 {
			continue
		}
		result.Score = math.Round(result.Score)
		if len(reasons) > 4 {
			reasons = reasons[:4]
		}
		result.Reasons = reasons
		results = append(results, result)
	}
	rank := map[string]int{"open": 0, "upcoming": 1, "unknown": 2, "closed": 3}
	sort.SliceStable(results, func(i, j int) bool {
		if results[i].Score != results[j].Score {
			return results[i].Score > results[j].Score
		}
		if rank[results[i].Competition.RegistrationState] != rank[results[j].Competition.RegistrationState] {
			return rank[results[i].Competition.RegistrationState] < rank[results[j].Competition.RegistrationState]
		}
		return results[i].Competition.ID < results[j].Competition.ID
	})
	return results, labels
}

// catalogItems lists every public competition (fixtures and approved submissions).
func catalogItems(r Repo) ([]Competition, error) {
	published, err := r.AllPublished()
	if err != nil {
		return nil, err
	}
	items := []Competition{}
	for _, base := range competitions {
		items = append(items, catalogState(base))
	}
	for _, d := range published {
		items = append(items, publishedCompetition(d))
	}
	return items, nil
}

func (w *Workspace) search(c *gin.Context) {
	query := strings.TrimSpace(c.Query("q"))
	if len([]rune(query)) > 200 {
		fail(c, 400, "Kata kunci terlalu panjang (maksimal 200 karakter).")
		return
	}
	if w.hit(c.Request.Context(), "search:"+c.ClientIP(), time.Minute) > 90 {
		fail(c, 429, "Terlalu banyak pencarian. Coba lagi sebentar lagi.")
		return
	}
	var items []Competition
	if !w.read(c, func(r Repo) (err error) {
		items, err = catalogItems(r)
		return err
	}) {
		return
	}
	mode := "keyword"
	var semantic map[string]float64
	if query != "" {
		if scores, ok := w.semanticScores(c.Request.Context(), query, items); ok {
			semantic, mode = scores, "semantic"
		}
	}
	results, labels := searchCatalog(items, query, time.Now(), semantic)
	if results == nil {
		results = []searchResult{}
	}
	if labels == nil {
		labels = []string{}
	}
	c.JSON(200, gin.H{"query": query, "mode": mode, "understood": labels, "results": results})
}
