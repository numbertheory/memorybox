package handler

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"memorybox/internal/model"
	"memorybox/internal/repo"
	"memorybox/internal/storage"
)

type PhotoStore interface {
	Create(ctx context.Context, p *model.Photo) error
	GetByUID(ctx context.Context, uid string) (*model.Photo, error)
	ListRecent(ctx context.Context, page, limit int) (model.PaginatedPhotos, error)
	Search(ctx context.Context, params repo.SearchParams) (model.PaginatedPhotos, error)
	UpdateMetadata(ctx context.Context, uid string, title *string, description *string, tags *[]string) (*model.Photo, error)
	DeleteByUID(ctx context.Context, uid string) (*model.Photo, error)
	ListTags(ctx context.Context, query string, limit int) ([]model.TagCount, error)
	GetSettings(ctx context.Context) (model.Settings, error)
	UpdateSettings(ctx context.Context, updates map[string]string) (model.Settings, error)
}

type Server struct {
	repo        PhotoStore
	storage     *storage.DiskStorage
	maxUploadMB int64
	corsOrigin  string
	healthCheck func(ctx context.Context) error
}

func NewServer(repo PhotoStore, store *storage.DiskStorage, maxUploadMB int64, corsOrigin string, healthCheck func(ctx context.Context) error) *Server {
	return &Server{
		repo:        repo,
		storage:     store,
		maxUploadMB: maxUploadMB,
		corsOrigin:  corsOrigin,
		healthCheck: healthCheck,
	}
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("POST /api/photos", s.handleUploadPhoto)
	mux.HandleFunc("POST /api/photos/upload", s.handleFlexibleUpload)
	mux.HandleFunc("GET /api/photos", s.handleListPhotos)
	mux.HandleFunc("GET /api/photos/search", s.handleSearchPhotos)
	mux.HandleFunc("GET /api/photos/{uid}", s.handleGetPhoto)
	mux.HandleFunc("PATCH /api/photos/{uid}", s.handleUpdatePhoto)
	mux.HandleFunc("PUT /api/photos/{uid}", s.handleUpdatePhoto)
	mux.HandleFunc("DELETE /api/photos/{uid}", s.handleDeletePhoto)
	mux.HandleFunc("GET /api/photos/{uid}/image", s.handleServeImage)
	mux.HandleFunc("GET /api/photos/{uid}/thumb", s.handleServeThumb)
	mux.HandleFunc("GET /api/tags", s.handleListTags)
	mux.HandleFunc("GET /api/settings", s.handleGetSettings)
	mux.HandleFunc("PATCH /api/settings", s.handleUpdateSettings)
	mux.HandleFunc("PUT /api/settings", s.handleUpdateSettings)

	return s.withMiddleware(mux)
}

func (s *Server) withMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		w.Header().Set("X-Content-Type-Options", "nosniff")
		if s.corsOrigin != "" {
			w.Header().Set("Access-Control-Allow-Origin", s.corsOrigin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Accept, X-Filename")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)

		slog.Info("http request",
			"method", r.Method,
			"path", r.URL.Path,
			"duration_ms", time.Since(start).Milliseconds(),
		)
	})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	if s.healthCheck != nil {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := s.healthCheck(ctx); err != nil {
			writeError(w, http.StatusServiceUnavailable, "database unavailable")
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(data); err != nil {
		slog.Error("encode json response", "err", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func parsePositiveInt(raw string, fallback int) int {
	if raw == "" {
		return fallback
	}
	v, err := strconv.Atoi(raw)
	if err != nil || v < 1 {
		return fallback
	}
	return v
}
