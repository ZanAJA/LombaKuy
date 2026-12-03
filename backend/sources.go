package main

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

func (w *Workspace) uploadSources(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 22<<20)
	if err := c.Request.ParseMultipartForm(22 << 20); err != nil {
		fail(c, 400, "Invalid sources or combined size exceeds 20 MB")
		return
	}
	defer c.Request.MultipartForm.RemoveAll()
	files := c.Request.MultipartForm.File["poster"]
	if len(files) < 1 || len(files) > 10 {
		fail(c, 400, "Attach 1-10 source files")
		return
	}
	version, err := strconv.Atoi(c.PostForm("version"))
	if err != nil {
		fail(c, 400, "Draft version required")
		return
	}
	var bodies [][]byte
	sources := []DraftSource{}
	total := 0
	for _, f := range files {
		b, media, err := readPoster(f)
		if err != nil {
			fail(c, 400, err.Error())
			return
		}
		total += len(b)
		if total > 20<<20 {
			fail(c, 400, "Combined sources must be under 20 MB")
			return
		}
		bodies = append(bodies, b)
		sources = append(sources, DraftSource{Key: newID(), Media: media})
	}
	if err := os.MkdirAll(filepath.Dir(w.posterPath("unused")), 0700); err != nil {
		fail(c, 500, "Could not prepare source storage")
		return
	}
	// Files are written before the transaction and removed again if it does not commit.
	written := []string{}
	success := false
	defer func() {
		if !success {
			for _, path := range written {
				os.Remove(path)
			}
		}
	}()
	for i, s := range sources {
		path := w.posterPath(s.Key)
		if err := os.WriteFile(path, bodies[i], 0600); err != nil {
			fail(c, 500, "Could not save all sources")
			return
		}
		written = append(written, path)
	}
	cover, _ := strconv.Atoi(c.PostForm("cover"))
	if cover < 0 || cover >= len(sources) {
		cover = 0
	}
	var d CompetitionDraft
	if !w.write(c, "Could not save source references", func(r Repo) error {
		var ok bool
		var err error
		d, ok, err = r.Draft(c.Param("id"), true)
		if err != nil {
			return err
		}
		if !ok || d.Owner != c.GetString("userID") {
			return reject(404, "Draft not found")
		}
		if d.Version != version {
			return reject(409, "Draft changed; reload before uploading")
		}
		d.Sources = sources
		d.PosterKey = sources[cover].Key
		d.PosterMedia = sources[cover].Media
		d.ReviewStatus = "draft"
		d.Version++
		d.SavedAt = time.Now().UTC()
		d.Evidence = cleanEvidence(d.Evidence, d.Caption, len(sources))
		return r.SaveDraft(d)
	}) {
		return
	} // Retain old files: published snapshots may still reference them.
	success = true
	c.JSON(200, d)
}
