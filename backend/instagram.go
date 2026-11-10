package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

var instagramPath = regexp.MustCompile(`^/(p|reel)/[A-Za-z0-9_-]{1,100}/?$`)

func instagramURL(raw string) (string, error) {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || len(raw) > 2048 || u.Scheme != "https" || u.User != nil || u.Port() != "" || (u.Host != "www.instagram.com" && u.Host != "instagram.com") || !instagramPath.MatchString(u.EscapedPath()) {
		return "", errors.New("Use an Instagram post URL: https://www.instagram.com/p/…/ (or /reel/…/)")
	}
	return "https://www.instagram.com" + strings.TrimRight(u.Path, "/") + "/", nil
}

// Pin the checked public address at connection time to prevent DNS rebinding.
func publicDial(ctx context.Context, network, address string) (net.Conn, error) {
	host, port, err := net.SplitHostPort(address)
	if err != nil {
		return nil, err
	}
	ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
	if err != nil {
		return nil, err
	}
	for _, ip := range ips {
		if !ip.IP.IsGlobalUnicast() || ip.IP.IsPrivate() || ip.IP.IsLoopback() || ip.IP.IsLinkLocalUnicast() || ip.IP.IsUnspecified() {
			return nil, errors.New("Non-public address blocked")
		}
	}
	if len(ips) == 0 {
		return nil, errors.New("No public address")
	}
	return (&net.Dialer{Timeout: 10 * time.Second}).DialContext(ctx, network, net.JoinHostPort(ips[0].IP.String(), port))
}
func instagramClient() *http.Client {
	return &http.Client{Timeout: 80 * time.Second, Transport: &http.Transport{DialContext: publicDial, TLSHandshakeTimeout: 10 * time.Second}, CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("Redirect blocked") }}
}
func validInstagramImage(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return strings.HasSuffix(host, ".cdninstagram.com") || strings.HasSuffix(host, ".fbcdn.net")
}

type instagramPost struct {
	URL        string   `json:"url"`
	Caption    string   `json:"caption"`
	Username   string   `json:"ownerUsername"`
	DisplayURL string   `json:"displayUrl"`
	Images     []string `json:"images"`
	Children   []struct {
		DisplayURL string `json:"displayUrl"`
		Type       string `json:"type"`
	} `json:"childPosts"`
	Type  string `json:"type"`
	Error string `json:"error"`
}
type instagramImport struct {
	URL      string   `json:"url"`
	Caption  string   `json:"caption"`
	Username string   `json:"username"`
	Images   []string `json:"images"`
	Warnings []string `json:"warnings"`
}

func retrieveInstagram(ctx context.Context, client *http.Client, token, canonical string) (*instagramImport, error) {
	payload, _ := json.Marshal(map[string]any{"directUrls": []string{canonical}, "resultsType": "details", "resultsLimit": 1})
	req, _ := http.NewRequestWithContext(ctx, "POST", "https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?timeout=60&memory=512", bytes.NewReader(payload))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	res, err := client.Do(req)
	if err != nil {
		return nil, errors.New("Instagram retrieval timed out or failed. Upload the poster instead.")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 && res.StatusCode != 201 {
		return nil, errors.New("Instagram provider could not retrieve this post. Upload the poster instead.")
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, (2<<20)+1))
	if err != nil || len(data) > 2<<20 {
		return nil, errors.New("Invalid provider response")
	}
	var posts []instagramPost
	if json.Unmarshal(data, &posts) != nil || len(posts) != 1 || posts[0].Error != "" {
		return nil, errors.New("Post unavailable or private. Upload the poster and paste its caption instead.")
	}
	post := posts[0]
	source, err := instagramURL(post.URL)
	if err != nil || source != canonical || len(post.Caption) > 8000 || len(post.Username) > 100 {
		return nil, errors.New("Provider returned an invalid or mismatched post")
	}
	result := &instagramImport{URL: source, Caption: post.Caption, Username: post.Username, Images: []string{}, Warnings: []string{}}
	urls := post.Images
	if len(post.Children) > 0 {
		urls = nil
		for _, child := range post.Children {
			if child.Type != "Video" {
				urls = append(urls, child.DisplayURL)
			} else {
				result.Warnings = append(result.Warnings, "A video slide was skipped; upload screenshots for its details.")
			}
		}
	}
	if len(urls) == 0 && len(post.Children) == 0 && post.Type != "Video" {
		urls = []string{post.DisplayURL}
	}
	if post.Type == "Video" {
		result.Warnings = append(result.Warnings, "Video content is not analyzed. Upload poster screenshots.")
	}
	if len(urls) > 10 {
		urls = urls[:10]
		result.Warnings = append(result.Warnings, "Only the first 10 images were imported.")
	}
	total := 0
	seen := map[string]bool{}
	for _, raw := range urls {
		if seen[raw] {
			continue
		}
		seen[raw] = true
		if !validInstagramImage(raw) {
			return nil, errors.New("Provider returned an unsupported image address. Upload manually.")
		}
		request, _ := http.NewRequestWithContext(ctx, "GET", raw, nil)
		response, err := client.Do(request)
		if err != nil {
			return nil, errors.New("An Instagram image expired or could not be downloaded. Retry or upload manually.")
		}
		b, readErr := io.ReadAll(io.LimitReader(response.Body, (6<<20)+1))
		response.Body.Close()
		total += len(b)
		mime := http.DetectContentType(b)
		if readErr != nil || response.StatusCode != 200 || len(b) > 6<<20 || total > 12<<20 || (mime != "image/jpeg" && mime != "image/png" && mime != "image/webp") {
			return nil, errors.New("Post images exceed supported size or format. Upload selected posters manually.")
		}
		result.Images = append(result.Images, "data:"+mime+";base64,"+base64.StdEncoding.EncodeToString(b))
	}
	if len(result.Images) == 0 && strings.TrimSpace(result.Caption) == "" {
		return nil, errors.New("No readable images or caption. Upload the poster manually.")
	}
	return result, nil
}

// Authentication is applied by the route; a separate per-user budget bounds paid calls.
func (w *Workspace) importInstagram(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 4096)
	var input struct {
		URL string `json:"url"`
	}
	if c.ShouldBindJSON(&input) != nil {
		fail(c, 400, "Enter an Instagram post URL")
		return
	}
	canonical, err := instagramURL(input.URL)
	if err != nil {
		fail(c, 400, err.Error())
		return
	}
	token := os.Getenv("APIFY_API_TOKEN")
	if token == "" {
		fail(c, 503, "Instagram import is not configured yet. Upload the poster and paste its caption below.")
		return
	}
	w.mutex.Lock()
	key := "instagram:" + c.GetString("userID")
	budget := w.attempts[key]
	if time.Now().After(budget.Until) {
		budget.Count = 0
		budget.Until = time.Now().Add(time.Hour)
	}
	budget.Count++
	w.attempts[key] = budget
	w.mutex.Unlock()
	if budget.Count > 6 {
		fail(c, 429, "Instagram import limit reached. Try again in an hour or upload manually.")
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 90*time.Second)
	defer cancel()
	result, err := retrieveInstagram(ctx, instagramClient(), token, canonical)
	if err != nil {
		fail(c, 502, err.Error())
		return
	}
	c.JSON(200, result)
}
