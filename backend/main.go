package main

import (
	"encoding/json"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"log"
	"net/http"
	"os"
)

type Competition struct {
	PosterImage          string              `json:"posterImage,omitempty"`
	Sources              []string            `json:"sources,omitempty"`
	Evidence             []SourceEvidence    `json:"evidence,omitempty"`
	RegistrationState    string              `json:"registrationState"`
	RegistrationStart    string              `json:"registrationStart,omitempty"`
	RegistrationDeadline string              `json:"registrationDeadline,omitempty"`
	DeadlineAt           string              `json:"deadlineAt,omitempty"`
	SourceCheckedAt      string              `json:"sourceCheckedAt,omitempty"`
	Caption              string              `json:"caption,omitempty"`
	Featured             bool                `json:"featured"`
	RequirementsList     []string            `json:"requirementsList"`
	Timeline             []map[string]string `json:"timeline"`
	Themes               []string            `json:"themes"`

	OfficialLink     string `json:"officialLink"`
	Status           string `json:"status"`
	ID               string `json:"id"`
	Title            string `json:"title"`
	Organizer        string `json:"organizer"`
	Category         string `json:"category"`
	Tag              string `json:"tag"`
	Tagline          string `json:"tagline"`
	Description      string `json:"description"`
	Deadline         string `json:"deadline"`
	DeadlineLong     string `json:"deadlineLong"`
	TeamMin          int    `json:"teamMin"`
	TeamMax          int    `json:"teamMax"`
	UniversityPolicy string `json:"universityPolicy"`
	Fee              string `json:"fee"`
	Format           string `json:"format"`
	Deliverables     string `json:"deliverables"`
	Accent           string `json:"accent"`
	Art              string `json:"art"`
}

var competitions []Competition

func getCompetition(id string) (Competition, bool) {
	for _, competition := range competitions {
		if competition.ID == id {
			return competition, true
		}
	}
	return Competition{}, false
}
func main() {
	_ = godotenv.Load()
	if os.Getenv("APP_ENV") == "production" {
		log.Fatal("Local workspace storage is development-only; configure PostgreSQL before production deployment")
	}
	catalog, err := os.ReadFile("catalog.json")
	if err != nil {
		log.Fatal(err)
	}
	if err = json.Unmarshal(catalog, &competitions); err != nil {
		log.Fatal(err)
	}
	path := os.Getenv("WORKSPACE_DATA_PATH")
	if path == "" {
		path = "data/workspace.json"
	}
	workspace, err := openWorkspace(path)
	if err != nil {
		log.Fatal(err)
	}
	// LOMBAKUY_STORAGE=local forces the development file store even when backend/.env sets
	// DATABASE_URL (an empty variable cannot override .env on Windows: it is deleted, not blanked).
	if os.Getenv("LOMBAKUY_STORAGE") == "local" {
		log.Printf("LOMBAKUY_STORAGE=local: using the development file store %s, not PostgreSQL", path)
	} else if url := os.Getenv("DATABASE_URL"); url != "" {
		if err := workspace.connectPostgres(url); err != nil {
			log.Fatal(err)
		}
	}
	// `go run . -migrate` applies migrations and the one-time legacy import, then exits.
	if len(os.Args) > 1 && os.Args[1] == "-migrate" {
		if workspace.db == nil {
			log.Fatal("-migrate needs DATABASE_URL")
		}
		log.Printf("Migrations and legacy import complete: %d accounts, %d teams, %d invitations, %d drafts", len(workspace.data.Accounts), len(workspace.data.Teams), len(workspace.data.Invitations), len(workspace.data.Drafts))
		return
	}
	router := gin.New()
	router.Use(gin.Recovery()) // Request logs below use route templates and omit OAuth codes.
	router.Use(func(ctx *gin.Context) {
		ctx.Header("X-Content-Type-Options", "nosniff")
		ctx.Header("Cache-Control", "no-store")
		ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, 22<<20)
		origin := ctx.GetHeader("Origin")
		if origin != "" && origin != "http://localhost:5173" && origin != "http://127.0.0.1:5173" && origin != "http://localhost:5174" && origin != "http://127.0.0.1:5174" && origin != workspace.oauthOrigin {
			ctx.AbortWithStatusJSON(403, gin.H{"error": "Origin not allowed"})
			return
		}
		if origin != "" {
			ctx.Header("Access-Control-Allow-Origin", origin)
			ctx.Header("Access-Control-Allow-Credentials", "true")
			ctx.Header("Access-Control-Allow-Headers", "Content-Type")
			ctx.Header("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS")
			ctx.Header("Vary", "Origin")
		}
		if ctx.Request.Method == "OPTIONS" {
			ctx.AbortWithStatus(204)
			return
		}
		ctx.Next()
	})
	api := router.Group("/api")
	workspace.routes(api)
	api.GET("/health", func(ctx *gin.Context) {
		ctx.JSON(200, gin.H{"status": "ok", "aiConfigured": aiConfigured(), "storage": func() string {
			if workspace.db != nil {
				return "postgresql"
			}
			return "local-development"
		}()})
	})
	api.GET("/competitions/:id/matches", workspace.auth, workspace.matches)
	api.POST("/competitions/:id/ask", workspace.askPublished)
	api.POST("/posters/extract", workspace.auth, handleExtract)
	api.POST("/posters/instagram", workspace.auth, workspace.importInstagram)
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("Local development API ready at http://127.0.0.1:%s", port)
	log.Fatal(router.Run("127.0.0.1:" + port))
}
