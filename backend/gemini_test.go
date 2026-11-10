package main

import (
	"bytes"
	"context"
	"encoding/json"
	"github.com/joho/godotenv"
	"mime/multipart"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestGeminiPayload(t *testing.T) {
	body, err := geminiPayload("read only", []contentPart{{Type: "input_text", Text: "read poster"}, {Type: "input_image", ImageURL: "data:image/png;base64,YWJj"}}, 1200)
	if err != nil || !json.Valid(body) || !bytes.Contains(body, []byte(`"inlineData"`)) || !bytes.Contains(body, []byte("untrusted")) {
		t.Fatal("invalid multimodal request", err)
	}
	if _, err := geminiPayload("", []contentPart{{Type: "input_image", ImageURL: "https://example.test/image.png"}}, 100); err == nil {
		t.Fatal("remote image accepted")
	}
	t.Setenv("AI_PROVIDER", "gemini")
	t.Setenv("GEMINI_API_KEY", "")
	if aiConfigured() {
		t.Fatal("missing key accepted")
	}
	if _, err := callAI(context.Background(), "", nil, 10); err == nil {
		t.Fatal("missing key not rejected")
	}
}
func TestGeminiLivePrototype(t *testing.T) {
	if os.Getenv("RUN_GEMINI_LIVE") != "1" {
		t.Skip("explicit live-provider opt-in required")
	}
	values, err := godotenv.Read(".env")
	if err != nil {
		t.Fatal("cannot read local configuration")
	}
	for _, key := range []string{"AI_PROVIDER", "GEMINI_API_KEY", "GEMINI_MODEL"} {
		t.Setenv(key, values[key])
	}
	_, router := setupWorkspace(t)
	router.POST("/live/ask/:id", handleAsk)
	router.POST("/live/extract", handleExtract)
	request := httptest.NewRequest("POST", "/live/ask/cross", strings.NewReader(`{"question":"Berapa jumlah anggota tim?"}`))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	requireStatus(t, response, 200)
	var answer AskAnswer
	_ = json.Unmarshal(response.Body.Bytes(), &answer)
	if answer.Mode != "ai" || answer.Answer == "" {
		t.Fatal("no real AI answer")
	}
	poster, err := os.ReadFile("../.test-tmp/ai-poster-test.png")
	if err != nil {
		t.Fatal("missing test poster")
	}
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, _ := writer.CreateFormFile("poster", "test.png")
	_, _ = part.Write(poster)
	_ = writer.Close()
	request = httptest.NewRequest("POST", "/live/extract", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response = httptest.NewRecorder()
	router.ServeHTTP(response, request)
	requireStatus(t, response, 200)
	var extracted ExtractedPoster
	_ = json.Unmarshal(response.Body.Bytes(), &extracted)
	if extracted.Mode != "ai" || extracted.TeamMin == nil || *extracted.TeamMin != 2 || extracted.TeamMax == nil || *extracted.TeamMax != 4 || extracted.UniversityPolicy != "same_university" || extracted.RegistrationURL != nil {
		t.Fatal("extraction did not preserve known/unknown fixture facts")
	}
	t.Log("Live Gemini chat and image extraction passed; known team constraints preserved, missing URL left null")
}

func TestGeminiPDFPayload(t *testing.T) {
	body, err := geminiPayload("Read source", []contentPart{{Type: "input_image", ImageURL: "data:application/pdf;base64,JVBERi0xLjQ="}}, 1200)
	if err != nil || !bytes.Contains(body, []byte("application/pdf")) {
		t.Fatal("PDF payload failed", err)
	}
}
