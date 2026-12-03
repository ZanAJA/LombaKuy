package main

import (
	"fmt"
	"github.com/gin-gonic/gin"
	"strings"
)

func draftCompetition(d CompetitionDraft) Competition {
	c := Competition{ID: d.ID, Title: d.Title, Organizer: d.Organizer, DeadlineLong: d.Deadline, UniversityPolicy: d.UniversityPolicy, Description: d.Notes, OfficialLink: d.RegistrationURL, Status: "Draf pribadi; informasi diperiksa pengguna, belum diverifikasi penyelenggara"}
	if d.TeamMin != nil {
		c.TeamMin = *d.TeamMin
	}
	if d.TeamMax != nil {
		c.TeamMax = *d.TeamMax
	}
	return c
}
func (w *Workspace) askDraft(c *gin.Context) {
	var d CompetitionDraft
	var ok bool
	if !w.read(c, func(r Repo) (err error) {
		d, ok, err = r.Draft(c.Param("id"), false)
		return err
	}) {
		return
	}
	if !ok || d.Owner != c.GetString("userID") {
		fail(c, 404, "Draft not found")
		return
	}
	var input AskRequest
	if c.ShouldBindJSON(&input) != nil || strings.TrimSpace(input.Question) == "" || len(input.Question) > 1000 {
		fail(c, 400, "Question must contain 1–1000 characters")
		return
	}
	if !aiConfigured() {
		fail(c, 503, "AI belum tersedia. Informasi tersimpan tetap dapat dibaca di formulir.")
		return
	}
	answer, err := guardedCompetitionAnswer(c.Request.Context(), draftCompetition(d), input.Question, callAI)
	if err != nil {
		fail(c, 502, "AI belum dapat menjawab. Coba lagi nanti; data draf tetap tersimpan.")
		return
	}
	source := fmt.Sprintf("Draf pribadi versi %d — catatan pengguna, bukan verifikasi penyelenggara", d.Version)
	c.JSON(200, gin.H{"answer": answer, "source": source, "mode": "ai", "version": d.Version, "sourceUrl": fmt.Sprintf("/api/drafts/%s/poster", d.ID)})
}
