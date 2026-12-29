package model

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	MaxTitleLength       = 250
	MaxDescriptionLength = 2000
	MaxTagsPerPhoto      = 25
	MaxTagLength         = 64
	MaxFilesPerUpload    = 64
	DefaultPageSize      = 25
	MaxPageSize          = 100
	ShortUIDLength       = 10
)

const uidAlphabet = "0123456789abcdefghijklmnopqrstuvwxyz"

type Photo struct {
	ID               int64     `json:"id"`
	UID              string    `json:"uid"`
	Title            string    `json:"title"`
	Description      string    `json:"description"`
	OriginalFilename string    `json:"original_filename"`
	StoredPath       string    `json:"-"`
	ThumbPath        string    `json:"-"`
	ContentType      string    `json:"content_type"`
	SizeBytes        int64     `json:"size_bytes"`
	Width            int       `json:"width"`
	Height           int       `json:"height"`
	Tags             []string  `json:"tags"`
	ImageURL         string    `json:"image_url"`
	ThumbURL         string    `json:"thumb_url"`
	ShowURL          string    `json:"show_url"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

func (p *Photo) PopulateURLs() {
	if p.Tags == nil {
		p.Tags = []string{}
	}
	p.ImageURL = "/api/photos/" + p.UID + "/image"
	p.ThumbURL = "/api/photos/" + p.UID + "/thumb"
	p.ShowURL = "/photos/" + p.UID + "/show"
}

type PaginatedPhotos struct {
	Items      []Photo `json:"items"`
	Total      int64   `json:"total"`
	Page       int     `json:"page"`
	Limit      int     `json:"limit"`
	TotalPages int     `json:"total_pages"`
}

type TagCount struct {
	Name  string `json:"name"`
	Count int64  `json:"count"`
}

type UpdatePhotoRequest struct {
	Title       *string   `json:"title"`
	Description *string   `json:"description"`
	Tags        *[]string `json:"tags"`
}

func GenerateShortUID() (string, error) {
	b := make([]byte, ShortUIDLength)
	alphaLen := big.NewInt(int64(len(uidAlphabet)))
	for i := range b {
		n, err := rand.Int(rand.Reader, alphaLen)
		if err != nil {
			return "", fmt.Errorf("generate random uid: %w", err)
		}
		b[i] = uidAlphabet[n.Int64()]
	}
	return string(b), nil
}

func ValidateTitle(title string) (string, error) {
	cleaned := strings.TrimSpace(title)
	if utf8.RuneCountInString(cleaned) > MaxTitleLength {
		return "", fmt.Errorf("title must be at most %d characters", MaxTitleLength)
	}
	return cleaned, nil
}

func ValidateDescription(description string) (string, error) {
	cleaned := strings.TrimSpace(description)
	if utf8.RuneCountInString(cleaned) > MaxDescriptionLength {
		return "", fmt.Errorf("description must be at most %d characters", MaxDescriptionLength)
	}
	return cleaned, nil
}

// NormalizeTags trims, lowercases, collapses whitespace, deduplicates, and validates tags.
func NormalizeTags(raw []string) ([]string, error) {
	seen := make(map[string]struct{}, len(raw))
	out := make([]string, 0, len(raw))

	for _, item := range raw {
		tag := strings.ToLower(strings.Join(strings.Fields(item), " "))
		if tag == "" {
			continue
		}
		if utf8.RuneCountInString(tag) > MaxTagLength {
			return nil, fmt.Errorf("each tag must be at most %d characters", MaxTagLength)
		}
		if _, dup := seen[tag]; dup {
			continue
		}
		seen[tag] = struct{}{}
		out = append(out, tag)
	}

	if len(out) > MaxTagsPerPhoto {
		return nil, fmt.Errorf("a photo can have at most %d tags", MaxTagsPerPhoto)
	}
	return out, nil
}

// ParseTagInput parses comma-separated tag strings into a flat slice before normalization.
func ParseTagInput(values []string) []string {
	var out []string
	for _, v := range values {
		parts := strings.Split(v, ",")
		out = append(out, parts...)
	}
	return out
}
