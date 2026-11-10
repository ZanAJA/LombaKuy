package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

type instagramTransport func(*http.Request) (*http.Response, error)

func (f instagramTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestInstagramURLBoundary(t *testing.T) {
	for _, raw := range []string{"http://instagram.com/p/abc/", "https://instagram.com.evil.test/p/a/", "https://user@instagram.com/p/a/", "https://instagram.com:443/p/a/", "https://instagram.com/p/a/../b/", "https://instagram.com/accounts/login/", "https://127.0.0.1/p/a/", "https://instagram.com/p/a%2fb/"} {
		if _, err := instagramURL(raw); err == nil {
			t.Errorf("accepted %s", raw)
		}
	}
	got, err := instagramURL("https://instagram.com/p/abc_123/?igsh=tracking#fragment")
	if err != nil || got != "https://www.instagram.com/p/abc_123/" {
		t.Fatalf("canonical URL: %q %v", got, err)
	}
	for _, raw := range []string{"http://s.cdninstagram.com/a", "https://cdninstagram.com.evil.test/a", "https://localhost/a", "https://s.fbcdn.net:8443/a", "https://user@s.fbcdn.net/a"} {
		if validInstagramImage(raw) {
			t.Errorf("unsafe image %s", raw)
		}
	}
}
func TestInstagramImportCarousel(t *testing.T) {
	canonical := "https://www.instagram.com/p/test/"
	calls := 0
	client := &http.Client{Transport: instagramTransport(func(r *http.Request) (*http.Response, error) {
		calls++
		body := "\xff\xd8\xff" + strings.Repeat("a", 100)
		if r.URL.Host == "api.apify.com" {
			if r.Header.Get("Authorization") != "Bearer test-key" {
				t.Fatal("missing auth")
			}
			var input map[string]any
			json.NewDecoder(r.Body).Decode(&input)
			if input["resultsType"] != "details" {
				t.Fatal("wrong retrieval mode")
			}
			body = `[{"url":"https://www.instagram.com/p/test/","ownerUsername":"organizer","caption":"Deadline unknown","childPosts":[{"type":"Image","displayUrl":"https://s.cdninstagram.com/1.jpg"},{"type":"Image","displayUrl":"https://s.fbcdn.net/2.jpg"}]}]`
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}}, nil
	})}
	result, err := retrieveInstagram(context.Background(), client, "test-key", canonical)
	if err != nil || len(result.Images) != 2 || result.Caption != "Deadline unknown" || calls != 3 {
		t.Fatalf("%+v %v calls=%d", result, err, calls)
	}
}
func TestInstagramRejectsMismatchedPostAndUnsafeMedia(t *testing.T) {
	for _, body := range []string{`[{"url":"https://www.instagram.com/p/other/","caption":"x"}]`, `[{"url":"https://www.instagram.com/p/test/","displayUrl":"https://127.0.0.1/secret"}]`, `[{"error":"private"}]`} {
		calls := 0
		client := &http.Client{Transport: instagramTransport(func(r *http.Request) (*http.Response, error) {
			calls++
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}}, nil
		})}
		if _, err := retrieveInstagram(context.Background(), client, "key", "https://www.instagram.com/p/test/"); err == nil {
			t.Fatal("unsafe provider response accepted")
		}
		if calls != 1 {
			t.Fatal("followed unsafe image")
		}
	}
}
func TestInstagramWithoutConfiguration(t *testing.T) {
	t.Setenv("APIFY_API_TOKEN", "")
	gin.SetMode(gin.TestMode)
	w := &Workspace{}
	router := gin.New()
	router.POST("/import", w.importInstagram)
	req := httptest.NewRequest("POST", "/import", strings.NewReader(`{"url":"https://instagram.com/p/test/"}`))
	req.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, req)
	requireStatus(t, response, 503)
	if !strings.Contains(response.Body.String(), "Upload the poster") {
		t.Fatal("missing manual fallback")
	}
}
func TestPublicDialBlocksLoopback(t *testing.T) {
	if connection, err := publicDial(context.Background(), "tcp", "127.0.0.1:80"); err == nil {
		connection.Close()
		t.Fatal("loopback accepted")
	}
}
