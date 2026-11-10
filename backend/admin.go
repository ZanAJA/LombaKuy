package main

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

type AdminLog struct {
	ID        string    `json:"id"`
	Timestamp time.Time `json:"timestamp"`
	Level     string    `json:"level"`
	Service   string    `json:"service"`
	Message   string    `json:"message"`
	Duration  string    `json:"duration"`
	Status    string    `json:"status"`
	Tags      []string  `json:"tags"`
}
type requestLogStore struct {
	mutex   sync.Mutex
	entries []AdminLog
}

func (w *Workspace) isAdmin(id string) bool {
	if id == "" {
		return false
	}
	for _, allowed := range strings.Split(os.Getenv("ADMIN_USER_IDS"), ",") {
		if strings.TrimSpace(allowed) == id {
			return true
		}
	}
	return false
}
func (w *Workspace) publicProfile(profile Profile) Profile {
	profile.IsAdmin = w.isAdmin(profile.ID)
	return profile
}
func (w *Workspace) requireAdmin(c *gin.Context) {
	if !w.isAdmin(c.GetString("userID")) {
		fail(c, http.StatusForbidden, "Akses admin diperlukan.")
	}
}
func (w *Workspace) captureRequest(c *gin.Context) {
	start := time.Now()
	c.Next()
	route := c.FullPath()
	if !strings.HasPrefix(route, "/api/") || strings.HasPrefix(route, "/api/admin/") {
		return
	}
	status := c.Writer.Status()
	level := "info"
	if status >= 500 {
		level = "error"
	} else if status >= 400 {
		level = "warning"
	}
	service := "api"
	if strings.Contains(route, "/auth/") {
		service = "auth"
	} else if strings.Contains(route, "/teams") || strings.Contains(route, "/invitations") {
		service = "teams"
	} else if strings.Contains(route, "/drafts") || strings.Contains(route, "/posters") {
		service = "documents"
	}
	// Route templates only: never record query strings, bodies, tokens, or profile data.
	entry := AdminLog{ID: newID(), Timestamp: time.Now().UTC(), Level: level, Service: service, Message: c.Request.Method + " " + route, Duration: strconv.FormatInt(time.Since(start).Milliseconds(), 10) + "ms", Status: strconv.Itoa(status), Tags: []string{strings.ToLower(c.Request.Method), service}}
	w.requestLogs.mutex.Lock()
	defer w.requestLogs.mutex.Unlock()
	w.requestLogs.entries = append(w.requestLogs.entries, entry)
	if len(w.requestLogs.entries) > 500 {
		w.requestLogs.entries = append([]AdminLog(nil), w.requestLogs.entries[len(w.requestLogs.entries)-500:]...)
	}
}
func (w *Workspace) adminLogs(c *gin.Context) {
	w.requestLogs.mutex.Lock()
	defer w.requestLogs.mutex.Unlock()
	result := make([]AdminLog, 0, len(w.requestLogs.entries))
	for i := len(w.requestLogs.entries) - 1; i >= 0; i-- {
		result = append(result, w.requestLogs.entries[i])
	}
	c.JSON(200, gin.H{"logs": result, "retention": 500, "persistent": false})
}
