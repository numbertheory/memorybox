package storage

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"image"
	"image/gif"
	"image/jpeg"
	"image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

const MaxThumbDimension = 640

type StoredFile struct {
	StoredPath  string
	ThumbPath   string
	ContentType string
	SizeBytes   int64
	Width       int
	Height      int
}

type DiskStorage struct {
	baseDir string
}

var allowedContentTypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/gif":  ".gif",
	"image/webp": ".webp",
}

func NewDiskStorage(baseDir string) (*DiskStorage, error) {
	abs, err := filepath.Abs(baseDir)
	if err != nil {
		return nil, fmt.Errorf("resolve storage dir: %w", err)
	}
	for _, sub := range []string{"originals", "thumbs"} {
		if err := os.MkdirAll(filepath.Join(abs, sub), 0o755); err != nil {
			return nil, fmt.Errorf("create storage subdir %s: %w", sub, err)
		}
	}
	return &DiskStorage{baseDir: abs}, nil
}

// Save reads an image stream, validates its actual bytes, saves the original untouched
// under a random 128-bit storage key (using exclusive creation so existing files can never
// be overwritten), extracts dimensions, and writes a resized JPEG thumbnail when decoding
// is supported.
func (s *DiskStorage) Save(r io.Reader, maxBytes int64) (StoredFile, error) {
	// Read sniffing header first (512 bytes) without buffering the whole file unnecessarily.
	sniff := make([]byte, 512)
	n, err := io.ReadFull(r, sniff)
	if err != nil && err != io.ErrUnexpectedEOF && err != io.EOF {
		return StoredFile{}, fmt.Errorf("read image header: %w", err)
	}
	sniff = sniff[:n]
	if n == 0 {
		return StoredFile{}, fmt.Errorf("uploaded file is empty")
	}

	contentType := http.DetectContentType(sniff)
	ext, ok := allowedContentTypes[contentType]
	if !ok {
		return StoredFile{}, fmt.Errorf("unsupported image type %q (allowed: jpeg, png, gif, webp)", contentType)
	}

	tmpDir := filepath.Join(s.baseDir, "originals")
	tmpFile, err := os.CreateTemp(tmpDir, ".upload-*")
	if err != nil {
		return StoredFile{}, fmt.Errorf("create temp file: %w", err)
	}
	tmpPath := tmpFile.Name()
	cleanupTmp := func() {
		_ = tmpFile.Close()
		_ = os.Remove(tmpPath)
	}

	limited := io.LimitReader(io.MultiReader(bytes.NewReader(sniff), r), maxBytes+1)
	written, err := io.Copy(tmpFile, limited)
	if err != nil {
		cleanupTmp()
		return StoredFile{}, fmt.Errorf("write image file: %w", err)
	}
	if written > maxBytes {
		cleanupTmp()
		return StoredFile{}, fmt.Errorf("file exceeds maximum allowed size of %d MB", maxBytes/(1024*1024))
	}
	if err := tmpFile.Close(); err != nil {
		_ = os.Remove(tmpPath)
		return StoredFile{}, fmt.Errorf("close temp file: %w", err)
	}

	var fileKey, prefix, origRel, origAbs string
	linked := false
	for attempt := 0; attempt < 3; attempt++ {
		key, keyErr := generateStorageKey()
		if keyErr != nil {
			_ = os.Remove(tmpPath)
			return StoredFile{}, keyErr
		}
		pfx := key[:2]
		rel := filepath.Join("originals", pfx, key+ext)
		abs := filepath.Join(s.baseDir, rel)
		if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
			_ = os.Remove(tmpPath)
			return StoredFile{}, fmt.Errorf("create original dir: %w", err)
		}
		// os.Link is atomic and fails with EEXIST rather than overwriting an existing file.
		if err := os.Link(tmpPath, abs); err != nil {
			if errors.Is(err, os.ErrExist) {
				continue
			}
			_ = os.Remove(tmpPath)
			return StoredFile{}, fmt.Errorf("finalize original file: %w", err)
		}
		_ = os.Remove(tmpPath)
		fileKey, prefix, origRel, origAbs = key, pfx, rel, abs
		linked = true
		break
	}
	if !linked {
		_ = os.Remove(tmpPath)
		return StoredFile{}, fmt.Errorf("failed to allocate unique storage filename")
	}

	width, height := decodeDimensions(origAbs)

	thumbRel := ""
	if generated, err := s.generateThumbnail(fileKey, prefix, origAbs, contentType); err == nil {
		thumbRel = generated
	}

	return StoredFile{
		StoredPath:  origRel,
		ThumbPath:   thumbRel,
		ContentType: contentType,
		SizeBytes:   written,
		Width:       width,
		Height:      height,
	}, nil
}

func generateStorageKey() (string, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", fmt.Errorf("generate storage key: %w", err)
	}
	return hex.EncodeToString(b[:]), nil
}

func (s *DiskStorage) Resolve(relPath string) (string, error) {
	if relPath == "" {
		return "", fmt.Errorf("empty path")
	}
	clean := filepath.Clean(relPath)
	abs := filepath.Join(s.baseDir, clean)
	rel, err := filepath.Rel(s.baseDir, abs)
	if err != nil || strings.HasPrefix(rel, "..") {
		return "", fmt.Errorf("invalid storage path")
	}
	return abs, nil
}

func (s *DiskStorage) Delete(storedPath, thumbPath string) {
	if storedPath != "" {
		if abs, err := s.Resolve(storedPath); err == nil {
			_ = os.Remove(abs)
		}
	}
	if thumbPath != "" {
		if abs, err := s.Resolve(thumbPath); err == nil {
			_ = os.Remove(abs)
		}
	}
}

func decodeDimensions(path string) (int, int) {
	f, err := os.Open(path)
	if err != nil {
		return 0, 0
	}
	defer f.Close()

	cfg, _, err := image.DecodeConfig(f)
	if err != nil {
		return 0, 0
	}
	return cfg.Width, cfg.Height
}

func (s *DiskStorage) generateThumbnail(uid, prefix, origAbs, contentType string) (string, error) {
	f, err := os.Open(origAbs)
	if err != nil {
		return "", err
	}
	defer f.Close()

	var src image.Image
	switch contentType {
	case "image/jpeg":
		src, err = jpeg.Decode(f)
	case "image/png":
		src, err = png.Decode(f)
	case "image/gif":
		src, err = gif.Decode(f)
	default:
		src, _, err = image.Decode(f)
	}
	if err != nil {
		return "", err
	}

	bounds := src.Bounds()
	srcW, srcH := bounds.Dx(), bounds.Dy()
	if srcW <= 0 || srcH <= 0 {
		return "", fmt.Errorf("invalid image dimensions")
	}

	// Skip re-encoding tiny images; serve original directly.
	if srcW <= MaxThumbDimension && srcH <= MaxThumbDimension && contentType != "image/gif" {
		return "", fmt.Errorf("image already small")
	}

	dstW, dstH := srcW, srcH
	if srcW >= srcH && srcW > MaxThumbDimension {
		dstW = MaxThumbDimension
		dstH = max(1, (srcH*MaxThumbDimension)/srcW)
	} else if srcH > srcW && srcH > MaxThumbDimension {
		dstH = MaxThumbDimension
		dstW = max(1, (srcW*MaxThumbDimension)/srcH)
	}

	dst := image.NewRGBA(image.Rect(0, 0, dstW, dstH))
	draw.BiLinear.Scale(dst, dst.Bounds(), src, bounds, draw.Over, nil)

	thumbRel := filepath.Join("thumbs", prefix, uid+".jpg")
	thumbAbs := filepath.Join(s.baseDir, thumbRel)
	if err := os.MkdirAll(filepath.Dir(thumbAbs), 0o755); err != nil {
		return "", err
	}

	out, err := os.OpenFile(thumbAbs, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return "", err
	}
	if err := jpeg.Encode(out, dst, &jpeg.Options{Quality: 82}); err != nil {
		_ = out.Close()
		_ = os.Remove(thumbAbs)
		return "", err
	}
	if err := out.Close(); err != nil {
		_ = os.Remove(thumbAbs)
		return "", err
	}
	return thumbRel, nil
}
