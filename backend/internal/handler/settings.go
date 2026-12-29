package handler

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"

	"memorybox/internal/model"
)

func (s *Server) handleGetSettings(w http.ResponseWriter, r *http.Request) {
	settings, err := s.repo.GetSettings(r.Context())
	if err != nil {
		slog.Error("get settings", "err", err)
		writeError(w, http.StatusInternalServerError, "failed to load settings")
		return
	}
	writeJSON(w, http.StatusOK, settings)
}

func (s *Server) handleUpdateSettings(w http.ResponseWriter, r *http.Request) {
	var req model.UpdateSettingsRequest
	r.Body = http.MaxBytesReader(w, r.Body, 64*1024)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	updates := make(map[string]string)

	if req.Theme != nil {
		id, err := model.ValidateThemeID(*req.Theme)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		updates["theme"] = id
	}
	if req.PreferredLightTheme != nil {
		id, err := model.ValidateThemeID(*req.PreferredLightTheme)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		updates["preferred_light_theme"] = id
	}
	if req.PreferredDarkTheme != nil {
		id, err := model.ValidateThemeID(*req.PreferredDarkTheme)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		updates["preferred_dark_theme"] = id
	}
	if req.SearchLayout != nil {
		layout, err := model.ValidateSearchLayout(*req.SearchLayout)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		updates["search_layout"] = layout
	}
	if req.ShowFilenames != nil {
		updates["show_filenames"] = strconv.FormatBool(*req.ShowFilenames)
	}
	if req.ConfirmDelete != nil {
		updates["confirm_delete"] = strconv.FormatBool(*req.ConfirmDelete)
	}
	if req.ReducedMotion != nil {
		updates["reduced_motion"] = strconv.FormatBool(*req.ReducedMotion)
	}

	settings, err := s.repo.UpdateSettings(r.Context(), updates)
	if err != nil {
		slog.Error("update settings", "err", err)
		writeError(w, http.StatusInternalServerError, "failed to save settings")
		return
	}
	writeJSON(w, http.StatusOK, settings)
}
