package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"mime"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"

	"memorybox/internal/model"
	"memorybox/internal/repo"
)

func (s *Server) handleUploadPhoto(w http.ResponseWriter, r *http.Request) {
	maxBytes := s.maxUploadMB * 1024 * 1024
	// Allow multi-file API requests while still enforcing maxBytes per file in storage.Save.
	maxBodyBytes := maxBytes*5 + 4*1024*1024
	if maxBodyBytes > 512*1024*1024 {
		maxBodyBytes = 512 * 1024 * 1024
	}
	if maxBodyBytes < maxBytes+2*1024*1024 {
		maxBodyBytes = maxBytes + 2*1024*1024
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)

	if err := r.ParseMultipartForm(16 << 20); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, fmt.Sprintf("upload request exceeds maximum total size of %d MB", maxBodyBytes/(1024*1024)))
			return
		}
		writeError(w, http.StatusBadRequest, "invalid multipart form upload")
		return
	}
	defer func() {
		if r.MultipartForm != nil {
			_ = r.MultipartForm.RemoveAll()
		}
	}()

	title, err := model.ValidateTitle(r.FormValue("title"))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	description, err := model.ValidateDescription(r.FormValue("description"))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	rawTagValues := append([]string{}, r.Form["tags"]...)
	rawTagValues = append(rawTagValues, r.Form["tag"]...)
	tags, err := model.NormalizeTags(model.ParseTagInput(rawTagValues))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	fileHeaders := r.MultipartForm.File["file"]
	if len(fileHeaders) == 0 {
		fileHeaders = r.MultipartForm.File["files"]
	}
	if len(fileHeaders) == 0 {
		writeError(w, http.StatusBadRequest, "no image file provided (use form field 'file' or 'files')")
		return
	}
	if len(fileHeaders) > model.MaxFilesPerUpload {
		writeError(w, http.StatusBadRequest, fmt.Sprintf("you can upload at most %d files at once", model.MaxFilesPerUpload))
		return
	}

	if len(fileHeaders) == 1 {
		photo, status, errMsg := s.saveUploadedFile(r, fileHeaders[0], title, description, tags, maxBytes)
		if errMsg != "" {
			writeError(w, status, errMsg)
			return
		}
		writeJSON(w, http.StatusCreated, photo)
		return
	}

	created := make([]model.Photo, 0, len(fileHeaders))
	failed := make([]map[string]string, 0)
	for _, fh := range fileHeaders {
		photo, _, errMsg := s.saveUploadedFile(r, fh, title, description, tags, maxBytes)
		if errMsg != "" {
			failed = append(failed, map[string]string{
				"filename": filepath.Base(fh.Filename),
				"error":    errMsg,
			})
			continue
		}
		created = append(created, *photo)
	}
	if len(created) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]any{
			"error":  "all uploaded files failed validation",
			"failed": failed,
		})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"items":  created,
		"failed": failed,
	})
}

func (s *Server) saveUploadedFile(
	r *http.Request,
	fh *multipart.FileHeader,
	title, description string,
	tags []string,
	maxBytes int64,
) (*model.Photo, int, string) {
	file, err := fh.Open()
	if err != nil {
		return nil, http.StatusBadRequest, "could not open uploaded file"
	}
	defer file.Close()

	stored, err := s.storage.Save(file, maxBytes)
	if err != nil {
		return nil, http.StatusBadRequest, err.Error()
	}

	uid, err := model.GenerateShortUID()
	if err != nil {
		s.storage.Delete(stored.StoredPath, stored.ThumbPath)
		slog.Error("generate uid", "err", err)
		return nil, http.StatusInternalServerError, "failed to generate photo id"
	}

	origName := strings.TrimSpace(filepath.Base(fh.Filename))
	if origName == "" || origName == "." {
		origName = uid
	}
	if len(origName) > 255 {
		origName = origName[:255]
	}

	photo := &model.Photo{
		UID:              uid,
		Title:            title,
		Description:      description,
		OriginalFilename: origName,
		StoredPath:       stored.StoredPath,
		ThumbPath:        stored.ThumbPath,
		ContentType:      stored.ContentType,
		SizeBytes:        stored.SizeBytes,
		Width:            stored.Width,
		Height:           stored.Height,
		Tags:             tags,
	}

	for attempt := 0; attempt < 3; attempt++ {
		err = s.repo.Create(r.Context(), photo)
		if err == nil {
			return photo, http.StatusCreated, ""
		}
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" && (pgErr.ConstraintName == "" || pgErr.ConstraintName == "photos_uid_key") {
			// Extremely rare short-UID collision; retry with a new UID.
			// Stored files use a separate random 128-bit key so existing files are never touched.
			newUID, genErr := model.GenerateShortUID()
			if genErr != nil {
				break
			}
			photo.UID = newUID
			continue
		}
		break
	}

	slog.Error("save photo record", "err", err)
	s.storage.Delete(stored.StoredPath, stored.ThumbPath)
	return nil, http.StatusInternalServerError, "failed to save photo metadata"
}

func (s *Server) handleListPhotos(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page := parsePositiveInt(q.Get("page"), 1)
	limit := parsePositiveInt(q.Get("limit"), model.DefaultPageSize)

	res, err := s.repo.ListRecent(r.Context(), page, limit)
	if err != nil {
		slog.Error("list recent photos", "err", err)
		writeError(w, http.StatusInternalServerError, "failed to list photos")
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleGetPhoto(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(r.PathValue("uid"))
	photo, err := s.repo.GetByUID(r.Context(), uid)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			writeError(w, http.StatusNotFound, "photo not found")
			return
		}
		slog.Error("get photo", "uid", uid, "err", err)
		writeError(w, http.StatusInternalServerError, "failed to load photo")
		return
	}
	writeJSON(w, http.StatusOK, photo)
}

func (s *Server) handleUpdatePhoto(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(r.PathValue("uid"))

	var req model.UpdatePhotoRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	var titlePtr *string
	if req.Title != nil {
		cleaned, err := model.ValidateTitle(*req.Title)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		titlePtr = &cleaned
	}

	var descPtr *string
	if req.Description != nil {
		cleaned, err := model.ValidateDescription(*req.Description)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		descPtr = &cleaned
	}

	var tagsPtr *[]string
	if req.Tags != nil {
		cleaned, err := model.NormalizeTags(*req.Tags)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		tagsPtr = &cleaned
	}

	photo, err := s.repo.UpdateMetadata(r.Context(), uid, titlePtr, descPtr, tagsPtr)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			writeError(w, http.StatusNotFound, "photo not found")
			return
		}
		slog.Error("update photo", "uid", uid, "err", err)
		writeError(w, http.StatusInternalServerError, "failed to update photo")
		return
	}
	writeJSON(w, http.StatusOK, photo)
}

func (s *Server) handleDeletePhoto(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(r.PathValue("uid"))
	deleted, err := s.repo.DeleteByUID(r.Context(), uid)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			writeError(w, http.StatusNotFound, "photo not found")
			return
		}
		slog.Error("delete photo", "uid", uid, "err", err)
		writeError(w, http.StatusInternalServerError, "failed to delete photo")
		return
	}
	s.storage.Delete(deleted.StoredPath, deleted.ThumbPath)
	writeJSON(w, http.StatusOK, map[string]string{"deleted": deleted.UID})
}

func (s *Server) handleServeImage(w http.ResponseWriter, r *http.Request) {
	s.servePhotoFile(w, r, false)
}

func (s *Server) handleServeThumb(w http.ResponseWriter, r *http.Request) {
	s.servePhotoFile(w, r, true)
}

func (s *Server) servePhotoFile(w http.ResponseWriter, r *http.Request, preferThumb bool) {
	uid := strings.TrimSpace(r.PathValue("uid"))
	photo, err := s.repo.GetByUID(r.Context(), uid)
	if err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			writeError(w, http.StatusNotFound, "photo not found")
			return
		}
		slog.Error("serve photo lookup", "uid", uid, "err", err)
		writeError(w, http.StatusInternalServerError, "failed to load photo")
		return
	}

	relPath := photo.StoredPath
	contentType := photo.ContentType
	isThumb := false

	if preferThumb && photo.ThumbPath != "" {
		if absThumb, err := s.storage.Resolve(photo.ThumbPath); err == nil {
			if _, statErr := os.Stat(absThumb); statErr == nil {
				relPath = photo.ThumbPath
				contentType = "image/jpeg"
				isThumb = true
			}
		}
	}

	absPath, err := s.storage.Resolve(relPath)
	if err != nil {
		writeError(w, http.StatusNotFound, "file not found")
		return
	}

	f, err := os.Open(absPath)
	if err != nil {
		writeError(w, http.StatusNotFound, "file not found")
		return
	}
	defer f.Close()

	info, err := f.Stat()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not read file metadata")
		return
	}

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	if !isThumb {
		disposition := "inline"
		if r.URL.Query().Get("download") == "1" {
			disposition = "attachment"
		}
		if cd := mime.FormatMediaType(disposition, map[string]string{"filename": photo.OriginalFilename}); cd != "" {
			w.Header().Set("Content-Disposition", cd)
		}
	}
	http.ServeContent(w, r, photo.OriginalFilename, info.ModTime(), f)
}
