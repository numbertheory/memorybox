package handler

import (
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"mime/multipart"
	"net/http"
	"path/filepath"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"

	"memorybox/internal/model"
)

// handleFlexibleUpload handles POST /api/photos/upload for iOS Shortcuts and other clients
// that either:
//   - send multipart/form-data with arbitrary file field names (e.g. "Converted Image"), or
//   - send the raw image bytes directly as the HTTP request body ("Request Body: File").
//
// The existing POST /api/photos endpoint remains unchanged.
func (s *Server) handleFlexibleUpload(w http.ResponseWriter, r *http.Request) {
	mediaType, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if strings.EqualFold(mediaType, "multipart/form-data") {
		s.handleFlexibleMultipartUpload(w, r)
		return
	}
	s.handleRawUpload(w, r)
}

func (s *Server) handleFlexibleMultipartUpload(w http.ResponseWriter, r *http.Request) {
	maxBytes := s.maxUploadMB * 1024 * 1024
	maxBodyBytes := s.calcMaxMultipartBodyBytes(maxBytes)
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

	q := r.URL.Query()
	rawTitle := r.FormValue("title")
	if rawTitle == "" {
		rawTitle = q.Get("title")
	}
	rawDesc := r.FormValue("description")
	if rawDesc == "" {
		rawDesc = q.Get("description")
	}
	rawTagValues := append([]string{}, r.Form["tags"]...)
	rawTagValues = append(rawTagValues, r.Form["tag"]...)
	if len(rawTagValues) == 0 {
		rawTagValues = append(rawTagValues, q["tags"]...)
		rawTagValues = append(rawTagValues, q["tag"]...)
	}

	title, err := model.ValidateTitle(rawTitle)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	description, err := model.ValidateDescription(rawDesc)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	tags, err := model.NormalizeTags(model.ParseTagInput(rawTagValues))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Collect uploaded files from ALL form field names (sorted for deterministic order).
	keys := make([]string, 0, len(r.MultipartForm.File))
	for k := range r.MultipartForm.File {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	var fileHeaders []*multipart.FileHeader
	for _, k := range keys {
		fileHeaders = append(fileHeaders, r.MultipartForm.File[k]...)
	}

	if len(fileHeaders) == 0 {
		writeError(w, http.StatusBadRequest, "no image file provided in multipart form")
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

func (s *Server) handleRawUpload(w http.ResponseWriter, r *http.Request) {
	maxBytes := s.maxUploadMB * 1024 * 1024
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes)

	q := r.URL.Query()
	title, err := model.ValidateTitle(q.Get("title"))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	description, err := model.ValidateDescription(q.Get("description"))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	rawTagValues := append([]string{}, q["tags"]...)
	rawTagValues = append(rawTagValues, q["tag"]...)
	tags, err := model.NormalizeTags(model.ParseTagInput(rawTagValues))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	origName := resolveRawFilename(r)
	photo, status, errMsg := s.saveUploadedStream(r, r.Body, origName, title, description, tags, maxBytes)
	if errMsg != "" {
		writeError(w, status, errMsg)
		return
	}
	writeJSON(w, http.StatusCreated, photo)
}

func (s *Server) saveUploadedStream(
	r *http.Request,
	body io.Reader,
	origName, title, description string,
	tags []string,
	maxBytes int64,
) (*model.Photo, int, string) {
	stored, err := s.storage.Save(body, maxBytes)
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return nil, http.StatusRequestEntityTooLarge, fmt.Sprintf("file exceeds maximum allowed size of %d MB", s.maxUploadMB)
		}
		return nil, http.StatusBadRequest, err.Error()
	}

	uid, err := model.GenerateShortUID()
	if err != nil {
		s.storage.Delete(stored.StoredPath, stored.ThumbPath)
		slog.Error("generate uid", "err", err)
		return nil, http.StatusInternalServerError, "failed to generate photo id"
	}

	name := strings.TrimSpace(filepath.Base(origName))
	if name == "" || name == "." || name == "/" {
		name = uid + extForContentType(stored.ContentType)
	}
	if len(name) > 255 {
		name = name[:255]
	}

	photo := &model.Photo{
		UID:              uid,
		Title:            title,
		Description:      description,
		OriginalFilename: name,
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

func (s *Server) calcMaxMultipartBodyBytes(maxBytes int64) int64 {
	maxBodyBytes := maxBytes*5 + 4*1024*1024
	if maxBodyBytes > 512*1024*1024 {
		maxBodyBytes = 512 * 1024 * 1024
	}
	if maxBodyBytes < maxBytes+2*1024*1024 {
		maxBodyBytes = maxBytes + 2*1024 * 1024
	}
	return maxBodyBytes
}

func resolveRawFilename(r *http.Request) string {
	if qName := strings.TrimSpace(r.URL.Query().Get("filename")); qName != "" {
		return qName
	}
	if hdrName := strings.TrimSpace(r.Header.Get("X-Filename")); hdrName != "" {
		return hdrName
	}
	if cd := r.Header.Get("Content-Disposition"); cd != "" {
		if _, params, err := mime.ParseMediaType(cd); err == nil {
			if cdName := strings.TrimSpace(params["filename"]); cdName != "" {
				return cdName
			}
		}
	}
	return ""
}

func extForContentType(ct string) string {
	switch ct {
	case "image/jpeg":
		return ".jpg"
	case "image/png":
		return ".png"
	case "image/gif":
		return ".gif"
	case "image/webp":
		return ".webp"
	default:
		return ""
	}
}
