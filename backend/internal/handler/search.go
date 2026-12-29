package handler

import (
	"log/slog"
	"net/http"
	"strings"

	"memorybox/internal/model"
	"memorybox/internal/repo"
)

func (s *Server) handleSearchPhotos(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	query := strings.TrimSpace(q.Get("q"))
	scope := strings.ToLower(strings.TrimSpace(q.Get("scope")))
	switch scope {
	case "title", "description", "tags":
	default:
		scope = "all"
	}

	rawTags := append([]string{}, q["tag"]...)
	rawTags = append(rawTags, q["tags"]...)
	tags, err := model.NormalizeTags(model.ParseTagInput(rawTags))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	page := parsePositiveInt(q.Get("page"), 1)
	limit := parsePositiveInt(q.Get("limit"), model.DefaultPageSize)

	res, err := s.repo.Search(r.Context(), repo.SearchParams{
		Query: query,
		Scope: scope,
		Tags:  tags,
		Page:  page,
		Limit: limit,
	})
	if err != nil {
		slog.Error("search photos", "err", err)
		writeError(w, http.StatusInternalServerError, "failed to search photos")
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleListTags(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	query := strings.TrimSpace(q.Get("q"))
	limit := parsePositiveInt(q.Get("limit"), 50)

	tags, err := s.repo.ListTags(r.Context(), query, limit)
	if err != nil {
		slog.Error("list tags", "err", err)
		writeError(w, http.StatusInternalServerError, "failed to list tags")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": tags})
}
