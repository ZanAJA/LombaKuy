package main

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"golang.org/x/oauth2"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestOAuthProvidersEndToEnd(t *testing.T) {
	for _, provider := range []string{"google", "github"} {
		t.Run(provider, func(t *testing.T) {
			w, router := setupWorkspace(t)
			var challenge string
			server := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
				rw.Header().Set("Content-Type", "application/json")
				switch r.URL.Path {
				case "/token":
					_ = r.ParseForm()
					digest := sha256.Sum256([]byte(r.Form.Get("code_verifier")))
					if base64.RawURLEncoding.EncodeToString(digest[:]) != challenge {
						t.Error("PKCE verifier mismatch")
					}
					fmt.Fprint(rw, `{"access_token":"test-token","token_type":"Bearer"}`)
				case "/user":
					if r.Header.Get("Authorization") != "Bearer test-token" {
						t.Error("missing bearer token")
					}
					if provider == "google" {
						fmt.Fprint(rw, `{"sub":"123","email":"oauth@example.test","name":"OAuth User","email_verified":true}`)
					} else {
						fmt.Fprint(rw, `{"id":123,"login":"oauth-user"}`)
					}
				case "/emails":
					fmt.Fprint(rw, `[{"email":"oauth@example.test","primary":true,"verified":true}]`)
				}
			}))
			defer server.Close()
			w.oauthProviders[provider] = oauthProvider{Config: oauth2.Config{ClientID: "test-id", ClientSecret: "test-secret", Endpoint: oauth2.Endpoint{AuthURL: server.URL + "/authorize", TokenURL: server.URL + "/token", AuthStyle: oauth2.AuthStyleInParams}}, UserURL: server.URL + "/user", EmailURL: server.URL + "/emails"}
			for i := 0; i < 2; i++ {
				start := httptest.NewRecorder()
				router.ServeHTTP(start, httptest.NewRequest("GET", "/api/auth/oauth/"+provider+"/start", nil))
				requireStatus(t, start, 302)
				target, _ := url.Parse(start.Header().Get("Location"))
				state := target.Query().Get("state")
				challenge = target.Query().Get("code_challenge")
				if state == "" || challenge == "" {
					t.Fatal("missing state or PKCE")
				}
				request := httptest.NewRequest("GET", "/api/auth/oauth/"+provider+"/callback?code=secret-code&state="+state, nil)
				request.AddCookie(start.Result().Cookies()[0])
				callback := httptest.NewRecorder()
				router.ServeHTTP(callback, request)
				requireStatus(t, callback, 303)
				if !strings.HasSuffix(callback.Header().Get("Location"), "/#/dashboard") {
					t.Fatal(callback.Header().Get("Location"))
				}
				found := false
				for _, cookie := range callback.Result().Cookies() {
					if cookie.MaxAge > 0 {
						found = true
						if !cookie.HttpOnly {
							t.Fatal("unsafe session")
						}
					}
				}
				if !found {
					t.Fatal("no session")
				}
				replay := httptest.NewRecorder()
				router.ServeHTTP(replay, request)
				if !strings.Contains(replay.Header().Get("Location"), "invalid_state") {
					t.Fatal("state replay accepted")
				}
			}
			if len(w.data.Accounts) != 1 {
				t.Fatal("duplicate account")
			}
			reopened, err := openWorkspace(w.path)
			if err != nil || len(reopened.data.OAuthIdentities) != 1 {
				t.Fatal("identity not persisted", err)
			}
			if err := w.withRepo(context.Background(), true, func(r Repo) error {
				_, err := oauthAccount(r, "other", oauthIdentity{"different", "oauth@example.test", "Other"})
				return err
			}); err != errOAuthEmailExists {
				t.Fatal("email silently linked")
			}
		})
	}
}
func TestOAuthRejectsInvalidAttempts(t *testing.T) {
	w, router := setupWorkspace(t)
	p := w.oauthProviders["google"]
	p.Config.ClientID = "test"
	p.Config.ClientSecret = "test"
	w.oauthProviders["google"] = p
	for _, scenario := range []string{"missing-cookie", "expired", "wrong-provider"} {
		state := newID()
		attempt := oauthAttempt{"google", "verifier", time.Now().Add(time.Minute)}
		if scenario == "expired" {
			attempt.Expires = time.Now().Add(-time.Minute)
		}
		if scenario == "wrong-provider" {
			attempt.Provider = "github"
		}
		w.oauthAttempts[sessionKey(state)] = attempt
		request := httptest.NewRequest("GET", "/api/auth/oauth/google/callback?code=secret&state="+state, nil)
		if scenario != "missing-cookie" {
			request.AddCookie(&http.Cookie{Name: "lombakuy_oauth_state", Value: state})
		}
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		if !strings.Contains(response.Header().Get("Location"), "invalid_state") {
			t.Fatal(scenario, "accepted")
		}
	}
}
func TestAdminAuthorizationAndSafeLogs(t *testing.T) {
	t.Setenv("ADMIN_USER_IDS", "")
	w, router := setupWorkspace(t)
	guest := &testClient{router: router}
	requireStatus(t, guest.request("GET", "/api/admin/logs", nil), 401)
	user, profile := registerClient(t, router, "AdminTest", "Campus", false)
	requireStatus(t, user.request("GET", "/api/admin/logs", nil), 403)
	profile.IsAdmin = true
	profile.Role = "admin"
	requireStatus(t, user.request("PATCH", "/api/profile/me", profile), 200)
	requireStatus(t, user.request("GET", "/api/admin/logs", nil), 403)
	t.Setenv("ADMIN_USER_IDS", profile.ID)
	for i := 0; i < 505; i++ {
		user.request("GET", "/api/auth/me?code=must-not-be-logged", nil)
	}
	response := user.request("GET", "/api/admin/logs", nil)
	requireStatus(t, response, 200)
	var result struct {
		Logs []AdminLog `json:"logs"`
	}
	_ = json.Unmarshal(response.Body.Bytes(), &result)
	if len(result.Logs) != 500 || strings.Contains(response.Body.String(), "must-not-be-logged") {
		t.Fatal("unsafe/unbounded logs")
	}
	if !w.publicProfile(profile).IsAdmin {
		t.Fatal("admin profile missing")
	}
	t.Setenv("ADMIN_USER_IDS", "")
	requireStatus(t, user.request("GET", "/api/admin/logs", nil), 403)
}

func TestOAuthRejectsUnverifiedEmail(t *testing.T) {
	w, _ := setupWorkspace(t)
	server := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Content-Type", "application/json")
		if r.URL.Path == "/google" {
			fmt.Fprint(rw, `{"sub":"123","email":"unverified@example.test","email_verified":false}`)
		} else if r.URL.Path == "/github" {
			fmt.Fprint(rw, `{"id":123,"login":"test"}`)
		} else {
			fmt.Fprint(rw, `[{"email":"unverified@example.test","primary":true,"verified":false}]`)
		}
	}))
	defer server.Close()
	for _, provider := range []string{"google", "github"} {
		_, err := w.providerIdentity(context.Background(), provider, oauthProvider{UserURL: server.URL + "/" + provider, EmailURL: server.URL + "/emails"}, &oauth2.Token{AccessToken: "test"})
		if err == nil {
			t.Fatal(provider, "accepted unverified email")
		}
	}
}
