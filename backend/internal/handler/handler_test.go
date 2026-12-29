package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgconn"

	"memorybox/internal/model"
	"memorybox/internal/repo"
	"memorybox/internal/storage"
)

type fakeRepo struct {
	photos            map[string]*model.Photo
	settings          model.Settings
	collisionsToForce int
}

func newFakeRepo() *fakeRepo {
	return &fakeRepo{
		photos:   make(map[string]*model.Photo),
		settings: model.DefaultSettings(),
	}
}

func (f *fakeRepo) Create(_ context.Context, p *model.Photo) error {
	if f.collisionsToForce > 0 {
		f.collisionsToForce--
		return &pgconn.PgError{Code: "23505", ConstraintName: "photos_uid_key"}
	}
	now := time.Now().UTC()
	cp := *p
	cp.ID = int64(len(f.photos) + 1)
	cp.CreatedAt = now
	cp.UpdatedAt = now
	cp.Tags = append([]string{}, p.Tags...)
	cp.PopulateURLs()
	f.photos[cp.UID] = &cp
	*p = cp
	return nil
}

func (f *fakeRepo) GetByUID(_ context.Context, uid string) (*model.Photo, error) {
	p, ok := f.photos[uid]
	if !ok {
		return nil, repo.ErrNotFound
	}
	cp := *p
	cp.Tags = append([]string{}, p.Tags...)
	return &cp, nil
}

func (f *fakeRepo) ListRecent(_ context.Context, page, limit int) (model.PaginatedPhotos, error) {
	items := make([]model.Photo, 0, len(f.photos))
	for _, p := range f.photos {
		items = append(items, *p)
	}
	return model.PaginatedPhotos{
		Items:      items,
		Total:      int64(len(items)),
		Page:       page,
		Limit:      limit,
		TotalPages: 1,
	}, nil
}

func (f *fakeRepo) Search(_ context.Context, params repo.SearchParams) (model.PaginatedPhotos, error) {
	items := make([]model.Photo, 0)
	for _, p := range f.photos {
		if params.Query != "" && !strings.Contains(strings.ToLower(p.Title), strings.ToLower(params.Query)) {
			continue
		}
		items = append(items, *p)
	}
	return model.PaginatedPhotos{
		Items:      items,
		Total:      int64(len(items)),
		Page:       params.Page,
		Limit:      params.Limit,
		TotalPages: 1,
	}, nil
}

func (f *fakeRepo) UpdateMetadata(_ context.Context, uid string, title *string, description *string, tags *[]string) (*model.Photo, error) {
	p, ok := f.photos[uid]
	if !ok {
		return nil, repo.ErrNotFound
	}
	if title != nil {
		p.Title = *title
	}
	if description != nil {
		p.Description = *description
	}
	if tags != nil {
		p.Tags = append([]string{}, *tags...)
	}
	p.UpdatedAt = time.Now().UTC()
	cp := *p
	return &cp, nil
}

func (f *fakeRepo) DeleteByUID(_ context.Context, uid string) (*model.Photo, error) {
	p, ok := f.photos[uid]
	if !ok {
		return nil, repo.ErrNotFound
	}
	delete(f.photos, uid)
	return p, nil
}

func (f *fakeRepo) ListTags(_ context.Context, _ string, _ int) ([]model.TagCount, error) {
	return []model.TagCount{}, nil
}

func (f *fakeRepo) GetSettings(_ context.Context) (model.Settings, error) {
	return f.settings, nil
}

func (f *fakeRepo) UpdateSettings(_ context.Context, updates map[string]string) (model.Settings, error) {
	for k, v := range updates {
		switch k {
		case "theme":
			f.settings.Theme = v
		case "preferred_light_theme":
			f.settings.PreferredLightTheme = v
		case "preferred_dark_theme":
			f.settings.PreferredDarkTheme = v
		case "search_layout":
			f.settings.SearchLayout = v
		case "show_filenames":
			f.settings.ShowFilenames, _ = strconv.ParseBool(v)
		case "confirm_delete":
			f.settings.ConfirmDelete, _ = strconv.ParseBool(v)
		case "reduced_motion":
			f.settings.ReducedMotion, _ = strconv.ParseBool(v)
		}
	}
	return f.settings, nil
}

func makeTestPNG(w, h int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.Set(x, y, color.RGBA{R: 120, G: 180, B: 220, A: 255})
		}
	}
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return buf.Bytes()
}

func TestValidationLimits(t *testing.T) {
	if _, err := model.ValidateTitle(strings.Repeat("a", 250)); err != nil {
		t.Fatalf("expected 250-char title to pass, got %v", err)
	}
	if _, err := model.ValidateTitle(strings.Repeat("a", 251)); err == nil {
		t.Fatalf("expected 251-char title to fail")
	}

	if _, err := model.ValidateDescription(strings.Repeat("b", 2000)); err != nil {
		t.Fatalf("expected 2000-char description to pass, got %v", err)
	}
	if _, err := model.ValidateDescription(strings.Repeat("b", 2001)); err == nil {
		t.Fatalf("expected 2001-char description to fail")
	}

	raw25 := make([]string, 25)
	for i := range raw25 {
		raw25[i] = fmt.Sprintf("tag%d", i)
	}
	got, err := model.NormalizeTags(raw25)
	if err != nil || len(got) != 25 {
		t.Fatalf("expected 25 tags to pass, got len=%d err=%v", len(got), err)
	}

	raw26 := append(raw25, "extra")
	if _, err := model.NormalizeTags(raw26); err == nil {
		t.Fatalf("expected 26 tags to fail")
	}

	// Dedup and normalization check
	deduped, err := model.NormalizeTags([]string{"  Summer  ", "summer", "Road  Trip", ""})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(deduped) != 2 || deduped[0] != "summer" || deduped[1] != "road trip" {
		t.Fatalf("unexpected normalized tags: %#v", deduped)
	}
}

func TestUploadUpdateServeDeleteFlow(t *testing.T) {
	dir := t.TempDir()
	store, err := storage.NewDiskStorage(dir)
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	srv := NewServer(fr, store, 50, "*", nil)
	ts := srv.Routes()

	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, err := mw.CreateFormFile("file", "sample.png")
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	_, _ = fw.Write(makeTestPNG(800, 600))
	_ = mw.WriteField("title", "Homelab Test")
	_ = mw.WriteField("description", "A nice test photo")
	_ = mw.WriteField("tags", "Test, Homelab, sample")
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/photos", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	rec := httptest.NewRecorder()
	ts.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var created model.Photo
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if len(created.UID) != model.ShortUIDLength {
		t.Fatalf("expected short uid of len %d, got %q", model.ShortUIDLength, created.UID)
	}
	if created.Width != 800 || created.Height != 600 {
		t.Fatalf("expected 800x600 dimensions, got %dx%d", created.Width, created.Height)
	}
	if len(created.Tags) != 3 {
		t.Fatalf("expected 3 tags, got %#v", created.Tags)
	}

	// Update metadata with invalid title (>250 chars) should fail.
	tooLong := strings.Repeat("x", 251)
	badPayload, _ := json.Marshal(map[string]any{"title": tooLong})
	patchBad := httptest.NewRequest(http.MethodPatch, "/api/photos/"+created.UID, bytes.NewReader(badPayload))
	patchBadRec := httptest.NewRecorder()
	ts.ServeHTTP(patchBadRec, patchBad)
	if patchBadRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for >250 title, got %d", patchBadRec.Code)
	}

	// Valid update.
	okPayload, _ := json.Marshal(map[string]any{
		"title":       "Updated Title",
		"description": "Updated description",
		"tags":        []string{"Updated", "Gallery"},
	})
	patchOK := httptest.NewRequest(http.MethodPatch, "/api/photos/"+created.UID, bytes.NewReader(okPayload))
	patchOKRec := httptest.NewRecorder()
	ts.ServeHTTP(patchOKRec, patchOK)
	if patchOKRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on patch, got %d: %s", patchOKRec.Code, patchOKRec.Body.String())
	}

	// Serve full-res image.
	imgReq := httptest.NewRequest(http.MethodGet, "/api/photos/"+created.UID+"/image", nil)
	imgRec := httptest.NewRecorder()
	ts.ServeHTTP(imgRec, imgReq)
	if imgRec.Code != http.StatusOK || imgRec.Header().Get("Content-Type") != "image/png" {
		t.Fatalf("expected 200 image/png, got %d %q", imgRec.Code, imgRec.Header().Get("Content-Type"))
	}

	// Serve thumbnail.
	thumbReq := httptest.NewRequest(http.MethodGet, "/api/photos/"+created.UID+"/thumb", nil)
	thumbRec := httptest.NewRecorder()
	ts.ServeHTTP(thumbRec, thumbReq)
	if thumbRec.Code != http.StatusOK || thumbRec.Header().Get("Content-Type") != "image/jpeg" {
		t.Fatalf("expected 200 image/jpeg thumb, got %d %q", thumbRec.Code, thumbRec.Header().Get("Content-Type"))
	}

	// Delete photo.
	delReq := httptest.NewRequest(http.MethodDelete, "/api/photos/"+created.UID, nil)
	delRec := httptest.NewRecorder()
	ts.ServeHTTP(delRec, delReq)
	if delRec.Code != http.StatusOK {
		t.Fatalf("expected 200 delete, got %d", delRec.Code)
	}
}

func TestUIDCollisionPreservesExistingFile(t *testing.T) {
	dir := t.TempDir()
	store, err := storage.NewDiskStorage(dir)
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	srv := NewServer(fr, store, 50, "*", nil)
	ts := srv.Routes()

	upload := func(name string, imgBytes []byte) model.Photo {
		var body bytes.Buffer
		mw := multipart.NewWriter(&body)
		fw, err := mw.CreateFormFile("file", name)
		if err != nil {
			t.Fatalf("create form file: %v", err)
		}
		_, _ = fw.Write(imgBytes)
		_ = mw.Close()

		req := httptest.NewRequest(http.MethodPost, "/api/photos", &body)
		req.Header.Set("Content-Type", mw.FormDataContentType())
		rec := httptest.NewRecorder()
		ts.ServeHTTP(rec, req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("upload %s failed (%d): %s", name, rec.Code, rec.Body.String())
		}
		var p model.Photo
		if err := json.Unmarshal(rec.Body.Bytes(), &p); err != nil {
			t.Fatalf("decode photo: %v", err)
		}
		return p
	}

	firstBytes := makeTestPNG(100, 100)
	first := upload("first.png", firstBytes)

	// Force a unique-constraint collision on the next Create call.
	fr.collisionsToForce = 1
	secondBytes := makeTestPNG(120, 120)
	second := upload("second.png", secondBytes)

	if fr.collisionsToForce != 0 {
		t.Fatalf("expected collision retry to trigger")
	}
	if first.UID == second.UID {
		t.Fatalf("expected distinct UIDs after retry")
	}

	// Verify both photos retain distinct stored paths and exact original bytes.
	storedFirst := fr.photos[first.UID]
	storedSecond := fr.photos[second.UID]
	if storedFirst.StoredPath == storedSecond.StoredPath {
		t.Fatalf("expected distinct storage paths, both got %q", storedFirst.StoredPath)
	}

	readImage := func(uid string) []byte {
		req := httptest.NewRequest(http.MethodGet, "/api/photos/"+uid+"/image", nil)
		rec := httptest.NewRecorder()
		ts.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("serve %s failed: %d", uid, rec.Code)
		}
		out, _ := io.ReadAll(rec.Body)
		return out
	}

	if !bytes.Equal(readImage(first.UID), firstBytes) {
		t.Fatalf("first photo bytes were corrupted")
	}
	if !bytes.Equal(readImage(second.UID), secondBytes) {
		t.Fatalf("second photo bytes do not match upload")
	}
}

func TestSettingsAPI(t *testing.T) {
	store, err := storage.NewDiskStorage(t.TempDir())
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	ts := NewServer(fr, store, 50, "*", nil).Routes()

	getReq := httptest.NewRequest(http.MethodGet, "/api/settings", nil)
	getRec := httptest.NewRecorder()
	ts.ServeHTTP(getRec, getReq)
	if getRec.Code != http.StatusOK {
		t.Fatalf("expected 200 GET /api/settings, got %d", getRec.Code)
	}

	// Custom fork theme IDs should be accepted.
	patchBody, _ := json.Marshal(map[string]any{
		"theme":          "my-custom-fork-theme",
		"search_layout":  "full",
		"show_filenames": false,
		"reduced_motion": true,
	})
	patchReq := httptest.NewRequest(http.MethodPatch, "/api/settings", bytes.NewReader(patchBody))
	patchRec := httptest.NewRecorder()
	ts.ServeHTTP(patchRec, patchReq)
	if patchRec.Code != http.StatusOK {
		t.Fatalf("expected 200 PATCH /api/settings, got %d: %s", patchRec.Code, patchRec.Body.String())
	}

	var updated model.Settings
	if err := json.Unmarshal(patchRec.Body.Bytes(), &updated); err != nil {
		t.Fatalf("decode settings: %v", err)
	}
	if updated.Theme != "my-custom-fork-theme" || updated.SearchLayout != "full" || updated.ShowFilenames || !updated.ReducedMotion {
		t.Fatalf("unexpected updated settings: %+v", updated)
	}

	// Invalid theme ID and invalid search layout should fail with 400.
	badBody, _ := json.Marshal(map[string]any{"theme": "../bad theme!"})
	badReq := httptest.NewRequest(http.MethodPatch, "/api/settings", bytes.NewReader(badBody))
	badRec := httptest.NewRecorder()
	ts.ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid theme id, got %d", badRec.Code)
	}
}

func TestMaxFilesPerUploadLimit(t *testing.T) {
	store, err := storage.NewDiskStorage(t.TempDir())
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	ts := NewServer(fr, store, 50, "*", nil).Routes()
	tinyPNG := makeTestPNG(8, 8)

	uploadBatch := func(count int) *httptest.ResponseRecorder {
		var body bytes.Buffer
		mw := multipart.NewWriter(&body)
		for i := 0; i < count; i++ {
			fw, err := mw.CreateFormFile("files", fmt.Sprintf("img_%02d.png", i))
			if err != nil {
				t.Fatalf("create form file: %v", err)
			}
			_, _ = fw.Write(tinyPNG)
		}
		_ = mw.Close()

		req := httptest.NewRequest(http.MethodPost, "/api/photos", &body)
		req.Header.Set("Content-Type", mw.FormDataContentType())
		rec := httptest.NewRecorder()
		ts.ServeHTTP(rec, req)
		return rec
	}

	if rec := uploadBatch(model.MaxFilesPerUpload + 1); rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for %d files, got %d: %s", model.MaxFilesPerUpload+1, rec.Code, rec.Body.String())
	}

	if rec := uploadBatch(model.MaxFilesPerUpload); rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for %d files, got %d: %s", model.MaxFilesPerUpload, rec.Code, rec.Body.String())
	}
}
