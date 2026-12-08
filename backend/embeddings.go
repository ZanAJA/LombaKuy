package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
)

// Embeddings power the meaning-based half of smart search. They are optional: with no AI key
// (or when the provider fails) search stays keyword-only. Vectors are cached by text hash in
// PostgreSQL (search_embeddings) and in process memory, so a catalog item is embedded once.

// embedTexts is a variable so tests can swap the provider.
var embedTexts = providerEmbeddings

func embeddingModel() string {
	switch aiProvider() {
	case "gemini":
		if m := os.Getenv("GEMINI_EMBEDDING_MODEL"); m != "" {
			return m
		}
		return "gemini-embedding-001"
	case "openai":
		if m := os.Getenv("OPENAI_EMBEDDING_MODEL"); m != "" {
			return m
		}
		return "text-embedding-3-small"
	}
	return ""
}

func embeddingsEnabled() bool {
	return os.Getenv("SEARCH_EMBEDDINGS") != "off" && aiConfigured() && embeddingModel() != ""
}

const embeddingDimensions = 768

func providerEmbeddings(ctx context.Context, texts []string, query bool) ([][]float32, error) {
	client := http.Client{Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("provider redirect refused") }}
	model := embeddingModel()
	var req *http.Request
	var err error
	switch aiProvider() {
	case "gemini":
		task := "RETRIEVAL_DOCUMENT"
		if query {
			task = "RETRIEVAL_QUERY"
		}
		type part struct {
			Text string `json:"text"`
		}
		type request struct {
			Model   string `json:"model"`
			Content struct {
				Parts []part `json:"parts"`
			} `json:"content"`
			TaskType             string `json:"taskType"`
			OutputDimensionality int    `json:"outputDimensionality"`
		}
		body := struct {
			Requests []request `json:"requests"`
		}{}
		for _, text := range texts {
			item := request{Model: "models/" + model, TaskType: task, OutputDimensionality: embeddingDimensions}
			item.Content.Parts = []part{{Text: text}}
			body.Requests = append(body.Requests, item)
		}
		payload, _ := json.Marshal(body)
		req, err = http.NewRequestWithContext(ctx, "POST", "https://generativelanguage.googleapis.com/v1beta/models/"+url.PathEscape(model)+":batchEmbedContents", bytes.NewReader(payload))
		if err != nil {
			return nil, err
		}
		req.Header.Set("x-goog-api-key", os.Getenv("GEMINI_API_KEY"))
	case "openai":
		payload, _ := json.Marshal(map[string]any{"model": model, "input": texts, "dimensions": embeddingDimensions})
		req, err = http.NewRequestWithContext(ctx, "POST", "https://api.openai.com/v1/embeddings", bytes.NewReader(payload))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Authorization", "Bearer "+os.Getenv("OPENAI_API_KEY"))
	default:
		return nil, errors.New("embeddings unsupported for this provider")
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := client.Do(req)
	if err != nil {
		return nil, errors.New("embedding request failed")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("embedding provider returned HTTP %d", res.StatusCode)
	}
	var out struct {
		Embeddings []struct {
			Values []float32 `json:"values"`
		} `json:"embeddings"`
		Data []struct {
			Embedding []float32 `json:"embedding"`
		} `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 32<<20)).Decode(&out); err != nil {
		return nil, errors.New("invalid embedding response")
	}
	vectors := [][]float32{}
	for _, e := range out.Embeddings {
		vectors = append(vectors, e.Values)
	}
	for _, e := range out.Data {
		vectors = append(vectors, e.Embedding)
	}
	if len(vectors) != len(texts) {
		return nil, errors.New("embedding count mismatch")
	}
	return vectors, nil
}

var embeddingCache = struct {
	sync.Mutex
	items map[string][]float32
}{items: map[string][]float32{}}

func embeddingKey(text string, query bool) string {
	kind := "doc"
	if query {
		kind = "query"
	}
	sum := sha256.Sum256([]byte(embeddingModel() + "\x00" + kind + "\x00" + text))
	return hex.EncodeToString(sum[:])
}

func competitionEmbeddingText(c Competition) string {
	parts := []string{c.Title, "Penyelenggara: " + c.Organizer, "Bidang: " + c.Category + " " + categoryLabelsID[c.Category], "Tema: " + strings.Join(c.Themes, ", "), c.Tagline, c.Description, "Karya: " + c.Deliverables, "Persyaratan: " + strings.Join(c.RequirementsList, "; "), "Format: " + c.Format, "Biaya: " + c.Fee}
	text := strings.Join(parts, "\n")
	if len(text) > 6000 {
		text = text[:6000]
	}
	return text
}

// embeddings returns one vector per text, from cache when possible.
func (w *Workspace) embeddings(ctx context.Context, texts []string, query bool) ([][]float32, error) {
	keys := make([]string, len(texts))
	vectors := make([][]float32, len(texts))
	missing := []int{}
	embeddingCache.Lock()
	for i, text := range texts {
		keys[i] = embeddingKey(text, query)
		vectors[i] = embeddingCache.items[keys[i]]
		if vectors[i] == nil {
			missing = append(missing, i)
		}
	}
	embeddingCache.Unlock()
	if len(missing) > 0 && w.pool != nil {
		lookup := []string{}
		for _, i := range missing {
			lookup = append(lookup, keys[i])
		}
		found := map[string][]float32{}
		_ = w.withConn(ctx, func(conn *pgx.Conn) error {
			rows, err := conn.Query(ctx, "SELECT hash, embedding FROM search_embeddings WHERE hash = ANY($1)", lookup)
			if err != nil {
				return err
			}
			defer rows.Close()
			for rows.Next() {
				var hash string
				var vector []float32
				if rows.Scan(&hash, &vector) == nil {
					found[hash] = vector
				}
			}
			return rows.Err()
		})
		still := []int{}
		for _, i := range missing {
			if vector, ok := found[keys[i]]; ok {
				vectors[i] = vector
			} else {
				still = append(still, i)
			}
		}
		missing = still
	}
	for start := 0; start < len(missing); start += 100 {
		end := min(start+100, len(missing))
		batch := []string{}
		for _, i := range missing[start:end] {
			batch = append(batch, texts[i])
		}
		fresh, err := embedTexts(ctx, batch, query)
		if err != nil {
			return nil, err
		}
		for j, i := range missing[start:end] {
			vectors[i] = fresh[j]
		}
		if w.pool != nil {
			_ = w.withConn(ctx, func(conn *pgx.Conn) error {
				for j, i := range missing[start:end] {
					if _, err := conn.Exec(ctx, "INSERT INTO search_embeddings (hash, model, embedding) VALUES ($1, $2, $3) ON CONFLICT (hash) DO NOTHING", keys[i], embeddingModel(), fresh[j]); err != nil {
						return err
					}
				}
				return nil
			})
		}
	}
	embeddingCache.Lock()
	if len(embeddingCache.items) > 5000 {
		embeddingCache.items = map[string][]float32{}
	}
	for i, vector := range vectors {
		embeddingCache.items[keys[i]] = vector
	}
	embeddingCache.Unlock()
	return vectors, nil
}

func cosine(a, b []float32) float64 {
	if len(a) != len(b) || len(a) == 0 {
		return 0
	}
	var dot, na, nb float64
	for i := range a {
		dot += float64(a[i]) * float64(b[i])
		na += float64(a[i]) * float64(a[i])
		nb += float64(b[i]) * float64(b[i])
	}
	if na == 0 || nb == 0 {
		return 0
	}
	return dot / math.Sqrt(na*nb)
}

// semanticScores reports cosine similarity between the query and each competition. ok is
// false when embeddings are off or the provider failed; search then stays keyword-only.
func (w *Workspace) semanticScores(ctx context.Context, query string, items []Competition) (map[string]float64, bool) {
	if !embeddingsEnabled() || len(items) == 0 {
		return nil, false
	}
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	texts := make([]string, len(items))
	for i, item := range items {
		texts[i] = competitionEmbeddingText(item)
	}
	docs, err := w.embeddings(ctx, texts, false)
	if err != nil {
		log.Printf("search embeddings unavailable: %v", err)
		return nil, false
	}
	queryVector, err := w.embeddings(ctx, []string{query}, true)
	if err != nil {
		log.Printf("search query embedding unavailable: %v", err)
		return nil, false
	}
	scores := map[string]float64{}
	for i, item := range items {
		scores[item.ID] = cosine(queryVector[0], docs[i])
	}
	return scores, true
}
