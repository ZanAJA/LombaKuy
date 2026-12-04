package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/mail"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"
)

type oauthProvider struct {
	Config            oauth2.Config
	UserURL, EmailURL string
}
type oauthAttempt struct {
	Provider, Verifier string
	Expires            time.Time
}
type oauthIdentity struct{ Subject, Email, Name string }

func (w *Workspace) configureOAuth() {
	w.oauthOrigin = strings.TrimRight(os.Getenv("OAUTH_PUBLIC_ORIGIN"), "/")
	if w.oauthOrigin == "" {
		w.oauthOrigin = "http://127.0.0.1:5174"
	}
	origin, err := url.Parse(w.oauthOrigin)
	if err != nil || origin.Host == "" || origin.User != nil || origin.Path != "" || origin.RawQuery != "" || origin.Fragment != "" || (origin.Scheme != "https" && !(origin.Scheme == "http" && (origin.Hostname() == "localhost" || origin.Hostname() == "127.0.0.1"))) {
		w.oauthOrigin = ""
	}
	w.oauthProviders = map[string]oauthProvider{}
	w.oauthAttempts = map[string]oauthAttempt{}
	w.oauthHTTP = &http.Client{Timeout: 12 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("OAuth redirect refused") }}
	for _, name := range []string{"google", "github"} {
		prefix := strings.ToUpper(name)
		config := oauth2.Config{ClientID: os.Getenv(prefix + "_CLIENT_ID"), ClientSecret: os.Getenv(prefix + "_CLIENT_SECRET"), RedirectURL: w.oauthOrigin + "/api/auth/oauth/" + name + "/callback"}
		provider := oauthProvider{Config: config}
		if name == "google" {
			provider.Config.Endpoint = oauth2.Endpoint{AuthURL: "https://accounts.google.com/o/oauth2/v2/auth", TokenURL: "https://oauth2.googleapis.com/token", AuthStyle: oauth2.AuthStyleInParams}
			provider.Config.Scopes = []string{"openid", "email", "profile"}
			provider.UserURL = "https://openidconnect.googleapis.com/v1/userinfo"
		} else {
			provider.Config.Endpoint = oauth2.Endpoint{AuthURL: "https://github.com/login/oauth/authorize", TokenURL: "https://github.com/login/oauth/access_token", AuthStyle: oauth2.AuthStyleInParams}
			provider.Config.Scopes = []string{"read:user", "user:email"}
			provider.UserURL = "https://api.github.com/user"
			provider.EmailURL = "https://api.github.com/user/emails"
		}
		w.oauthProviders[name] = provider
	}
}
func (w *Workspace) providerEnabled(name string) bool {
	p, ok := w.oauthProviders[name]
	return ok && w.oauthOrigin != "" && p.Config.ClientID != "" && p.Config.ClientSecret != ""
}
func (w *Workspace) oauthStatus(c *gin.Context) {
	c.JSON(200, gin.H{"google": w.providerEnabled("google"), "github": w.providerEnabled("github")})
}
func (w *Workspace) oauthCookie(c *gin.Context, value string, maxAge int) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("lombakuy_oauth_state", value, maxAge, "/api/auth/oauth", "", strings.HasPrefix(w.oauthOrigin, "https://"), true)
}
func (w *Workspace) oauthStart(c *gin.Context) {
	name := c.Param("provider")
	if !w.providerEnabled(name) {
		fail(c, 503, "Provider sign-in is not configured.")
		return
	}
	state, verifier := newID(), oauth2.GenerateVerifier()
	w.mutex.Lock()
	for key, value := range w.oauthAttempts {
		if time.Now().After(value.Expires) {
			delete(w.oauthAttempts, key)
		}
	}
	if len(w.oauthAttempts) >= 1000 {
		w.mutex.Unlock()
		fail(c, 429, "Please try again later.")
		return
	}
	w.oauthAttempts[sessionKey(state)] = oauthAttempt{name, verifier, time.Now().Add(10 * time.Minute)}
	w.mutex.Unlock()
	w.oauthCookie(c, state, 600)
	c.Header("Referrer-Policy", "no-referrer")
	provider := w.oauthProviders[name]
	c.Redirect(http.StatusFound, provider.Config.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier)))
}
func (w *Workspace) oauthError(c *gin.Context, code string) {
	c.Header("Referrer-Policy", "no-referrer")
	c.Redirect(http.StatusSeeOther, w.oauthOrigin+"/?auth_error="+url.QueryEscape(code)+"#/home")
}
func (w *Workspace) oauthCallback(c *gin.Context) {
	name, state := c.Param("provider"), c.Query("state")
	if !w.providerEnabled(name) {
		fail(c, 503, "Provider sign-in is not configured.")
		return
	}
	cookie, _ := c.Cookie("lombakuy_oauth_state")
	if state == "" || len(state) > 128 || subtle.ConstantTimeCompare([]byte(cookie), []byte(state)) != 1 {
		w.oauthError(c, "invalid_state")
		return
	}
	w.mutex.Lock()
	attempt, ok := w.oauthAttempts[sessionKey(state)]
	delete(w.oauthAttempts, sessionKey(state))
	w.mutex.Unlock()
	w.oauthCookie(c, "", -1)
	if !ok || attempt.Provider != name || time.Now().After(attempt.Expires) {
		w.oauthError(c, "invalid_state")
		return
	}
	if c.Query("error") != "" {
		w.oauthError(c, "cancelled")
		return
	}
	code := c.Query("code")
	if code == "" || len(code) > 4096 {
		w.oauthError(c, "failed")
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 20*time.Second)
	defer cancel()
	ctx = context.WithValue(ctx, oauth2.HTTPClient, w.oauthHTTP)
	provider := w.oauthProviders[name]
	token, err := provider.Config.Exchange(ctx, code, oauth2.VerifierOption(attempt.Verifier))
	if err != nil {
		w.oauthError(c, "failed")
		return
	}
	identity, err := w.providerIdentity(ctx, name, provider, token)
	if err != nil {
		w.oauthError(c, "verified_email_required")
		return
	}
	var sessionToken string
	err = w.withRepo(c.Request.Context(), true, func(r Repo) error {
		id, err := oauthAccount(r, name, identity)
		if err != nil {
			return err
		}
		sessionToken, err = newSession(r, c, id)
		return err
	})
	if err != nil {
		if errors.Is(err, errOAuthEmailExists) {
			w.oauthError(c, "email_exists")
		} else {
			log.Printf("OAuth sign-in failed: %v", err)
			w.oauthError(c, "failed")
		}
		return
	}
	w.setCookie(c, sessionToken, 86400)
	c.Header("Referrer-Policy", "no-referrer")
	c.Redirect(http.StatusSeeOther, w.oauthOrigin+"/#/dashboard")
}
func (w *Workspace) providerJSON(ctx context.Context, target, accessToken string, output any) error {
	request, err := http.NewRequestWithContext(ctx, "GET", target, nil)
	if err != nil {
		return err
	}
	request.Header.Set("Authorization", "Bearer "+accessToken)
	request.Header.Set("Accept", "application/json")
	request.Header.Set("User-Agent", "Kompekan")
	response, err := w.oauthHTTP.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != 200 {
		return errors.New("provider request failed")
	}
	return json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(output)
}
func (w *Workspace) providerIdentity(ctx context.Context, name string, provider oauthProvider, token *oauth2.Token) (oauthIdentity, error) {
	var identity oauthIdentity
	if name == "google" {
		var user struct {
			Sub      string `json:"sub"`
			Email    string `json:"email"`
			Name     string `json:"name"`
			Verified bool   `json:"email_verified"`
		}
		if err := w.providerJSON(ctx, provider.UserURL, token.AccessToken, &user); err != nil {
			return identity, err
		}
		if !user.Verified {
			return identity, errors.New("unverified email")
		}
		identity = oauthIdentity{user.Sub, user.Email, user.Name}
	} else {
		var user struct {
			ID    int64  `json:"id"`
			Login string `json:"login"`
			Name  string `json:"name"`
		}
		if err := w.providerJSON(ctx, provider.UserURL, token.AccessToken, &user); err != nil {
			return identity, err
		}
		if user.ID <= 0 {
			return identity, errors.New("invalid identity")
		}
		var emails []struct {
			Email    string `json:"email"`
			Primary  bool   `json:"primary"`
			Verified bool   `json:"verified"`
		}
		if err := w.providerJSON(ctx, provider.EmailURL, token.AccessToken, &emails); err != nil {
			return identity, err
		}
		identity.Subject = strconv.FormatInt(user.ID, 10)
		identity.Name = user.Name
		if identity.Name == "" {
			identity.Name = user.Login
		}
		for _, email := range emails {
			if email.Primary && email.Verified {
				identity.Email = email.Email
				break
			}
		}
	}
	identity.Email = strings.ToLower(strings.TrimSpace(identity.Email))
	identity.Name = strings.TrimSpace(identity.Name)
	address, err := mail.ParseAddress(identity.Email)
	if err != nil || address.Address != identity.Email || len(identity.Email) > 254 || identity.Subject == "" || len(identity.Subject) > 255 {
		return identity, errors.New("invalid identity")
	}
	if identity.Name == "" {
		identity.Name = "Peserta"
	}
	if len([]rune(identity.Name)) > 80 {
		identity.Name = string([]rune(identity.Name)[:80])
	}
	return identity, nil
}

var errOAuthEmailExists = errors.New("email already belongs to another account")

// Runs inside the caller's transaction. Never link accounts solely by email.
func oauthAccount(r Repo, provider string, identity oauthIdentity) (string, error) {
	key := provider + ":" + identity.Subject
	if id, ok, err := r.OAuthUser(key); err != nil {
		return "", err
	} else if ok {
		if _, exists, err := r.Account(id, false); err != nil || !exists {
			return "", errors.Join(errors.New("missing account"), err)
		}
		return id, nil
	}
	if _, exists, err := r.AccountByEmail(identity.Email); err != nil {
		return "", err
	} else if exists {
		return "", errOAuthEmailExists
	}
	id := newID()
	profile := Profile{ID: id, Name: identity.Name, Email: identity.Email, Avatar: strings.ToUpper(string([]rune(identity.Name)[0])), Skills: []string{}, Interests: []string{}, SavedCompetitions: []string{}}
	if err := r.SaveAccount(Account{Profile: profile}); err != nil {
		return "", err
	}
	return id, r.LinkOAuth(key, id)
}
