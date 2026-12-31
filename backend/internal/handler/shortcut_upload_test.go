package handler

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"

	"memorybox/internal/model"
	"memorybox/internal/storage"
)

func makeTestJPEG(w, h int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.Set(x, y, color.RGBA{R: 220, G: 140, B: 80, A: 255})
		}
	}
	var buf bytes.Buffer
	_ = jpeg.Encode(&buf, img, &jpeg.Options{Quality: 85})
	return buf.Bytes()
}

func TestFlexibleUploadArbitraryMultipartKey(t *testing.T) {
	store, err := storage.NewDiskStorage(t.TempDir())
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	ts := NewServer(fr, store, 50, "*", nil).Routes()

	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	// Mimic iOS Shortcuts sending a Form field whose key is "Converted Image".
	fw, err := mw.CreateFormFile("Converted Image", "IMG_1234.JPG")
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	_, _ = fw.Write(makeTestJPEG(640, 480))
	_ = mw.WriteField("title", "From iPhone")
	_ = mw.WriteField("tags", "ios,shortcut")
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/photos/upload", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	rec := httptest.NewRecorder()
	ts.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var photo model.Photo
	if err := json.Unmarshal(rec.Body.Bytes(), &photo); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if photo.OriginalFilename != "IMG_1234.JPG" || photo.ContentType != "image/jpeg" {
		t.Fatalf("unexpected photo metadata: %+v", photo)
	}
	if photo.Title != "From iPhone" || len(photo.Tags) != 2 {
		t.Fatalf("unexpected title/tags: %+v", photo)
	}
}

func TestFlexibleUploadMultipleArbitraryKeysAndLimit(t *testing.T) {
	store, err := storage.NewDiskStorage(t.TempDir())
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	ts := NewServer(fr, store, 50, "*", nil).Routes()
	jpgBytes := makeTestJPEG(32, 32)

	// Two files under completely different arbitrary keys.
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw1, _ := mw.CreateFormFile("Converted Image 1", "one.jpg")
	_, _ = fw1.Write(jpgBytes)
	fw2, _ := mw.CreateFormFile("Another Photo", "two.jpg")
	_, _ = fw2.Write(jpgBytes)
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/photos/upload?tags=batch,ios", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	rec := httptest.NewRecorder()
	ts.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}
	var multi struct {
		Items  []model.Photo       `json:"items"`
		Failed []map[string]string `json:"failed"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &multi); err != nil {
		t.Fatalf("decode multi response: %v", err)
	}
	if len(multi.Items) != 2 || len(multi.Failed) != 0 {
		t.Fatalf("expected 2 created, 0 failed; got %+v", multi)
	}

	// Enforce 64-file limit across arbitrary keys.
	var overBody bytes.Buffer
	omw := multipart.NewWriter(&overBody)
	for i := 0; i < model.MaxFilesPerUpload+1; i++ {
		fw, _ := omw.CreateFormFile(fmt.Sprintf("img_%d", i), fmt.Sprintf("%d.jpg", i))
		_, _ = fw.Write(jpgBytes)
	}
	_ = omw.Close()

	overReq := httptest.NewRequest(http.MethodPost, "/api/photos/upload", &overBody)
	overReq.Header.Set("Content-Type", omw.FormDataContentType())
	overRec := httptest.NewRecorder()
	ts.ServeHTTP(overRec, overReq)

	if overRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for >64 files, got %d: %s", overRec.Code, overRec.Body.String())
	}
}

func TestFlexibleUploadRawBinaryBody(t *testing.T) {
	store, err := storage.NewDiskStorage(t.TempDir())
	if err != nil {
		t.Fatalf("new storage: %v", err)
	}
	fr := newFakeRepo()
	ts := NewServer(fr, store, 50, "*", nil).Routes()

	jpgBytes := makeTestJPEG(320, 240)
	req := httptest.NewRequest(http.MethodPost, "/api/photos/upload?title=Raw+Shot&tags=shortcut,raw", bytes.NewReader(jpgBytes))
	req.Header.Set("Content-Type", "image/jpeg")
	req.Header.Set("X-Filename", "shortcut_shot.jpg")
	rec := httptest.NewRecorder()
	ts.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}
	var photo model.Photo
	if err := json.Unmarshal(rec.Body.Bytes(), &photo); err != nil {
		t.Fatalf("decode raw response: %v", err)
	}
	if photo.OriginalFilename != "shortcut_shot.jpg" || photo.Width != 320 || photo.Height != 240 {
		t.Fatalf("unexpected raw photo metadata: %+v", photo)
	}
	if photo.Title != "Raw Shot" || len(photo.Tags) != 2 {
		t.Fatalf("unexpected title/tags: %+v", photo)
	}

	// Verify fallback filename gets the sniffed extension when no filename is given.
	req2 := httptest.NewRequest(http.MethodPost, "/api/photos/upload", bytes.NewReader(jpgBytes))
	req2.Header.Set("Content-Type", "application/octet-stream")
	rec2 := httptest.NewRecorder()
	ts.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusCreated {
		t.Fatalf("expected 201 for octet-stream, got %d: %s", rec2.Code, rec2.Body.String())
	}
	var photo2 model.Photo
	_ = json.Unmarshal(rec2.Body.Bytes(), &photo2)
	if photo2.OriginalFilename != photo2.UID+".jpg" {
		t.Fatalf("expected fallback filename %s.jpg, got %q", photo2.UID, photo2.OriginalFilename)
	}
}
