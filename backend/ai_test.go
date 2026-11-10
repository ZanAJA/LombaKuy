package main

import (
	"bytes"
	"mime/multipart"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestExtractionWithoutProviderDoesNotInventResults(test *testing.T) {
	test.Setenv("AI_PROVIDER", "openai")
	test.Setenv("OPENAI_API_KEY", "")
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.POST("/extract", handleExtract)
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("poster", "poster.png")
	if err != nil {
		test.Fatal(err)
	}
	_, _ = part.Write([]byte("\x89PNG\r\n\x1a\n" + strings.Repeat("\x00", 128)))
	_ = writer.Close()
	request := httptest.NewRequest("POST", "/extract", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	requireStatus(test, response, 503)
	if strings.Contains(response.Body.String(), "team_min") || strings.Contains(response.Body.String(), "title") {
		test.Fatal("invented extraction result")
	}
}

func TestInvalidUploadSignatureRejected(test *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.POST("/extract", handleExtract)
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("poster", "fake.png")
	if err != nil {
		test.Fatal(err)
	}
	_, _ = part.Write([]byte("<script>not an image</script>"))
	_ = writer.Close()
	request := httptest.NewRequest("POST", "/extract", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	requireStatus(test, response, 400)
}

func TestChatUnknownFactsAndCompetitionScope(test *testing.T) {
	test.Setenv("AI_PROVIDER", "openai")
	test.Setenv("OPENAI_API_KEY", "")
	_, router := setupWorkspace(test)
	router.POST("/api/competitions/:id/ask", handleAsk)
	client := &testClient{router: router}
	response := client.request("POST", "/api/competitions/cross/ask", gin.H{"question": "What is the prize?"})
	requireStatus(test, response, 200)
	if !strings.Contains(response.Body.String(), "enough verified information") || !strings.Contains(response.Body.String(), "Fictional demo") {
		test.Fatal("unknown answer not qualified")
	}
	requireStatus(test, client.request("POST", "/api/competitions/not-found/ask", gin.H{"question": "What is the deadline?"}), 404)
	requireStatus(test, client.request("POST", "/api/competitions/cross/ask", gin.H{"question": strings.Repeat("x", 1001)}), 400)
}
