package model

import (
	"fmt"
	"regexp"
	"strings"
)

const (
	DefaultLightTheme = "daylight"
	DefaultDarkTheme  = "obsidian"
)

var themeIDPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,63}$`)

type Settings struct {
	Theme               string `json:"theme"`
	PreferredLightTheme string `json:"preferred_light_theme"`
	PreferredDarkTheme  string `json:"preferred_dark_theme"`
	SearchLayout        string `json:"search_layout"` // "grid" | "full"
	ShowFilenames       bool   `json:"show_filenames"`
	ConfirmDelete       bool   `json:"confirm_delete"`
	ReducedMotion       bool   `json:"reduced_motion"`
}

func DefaultSettings() Settings {
	return Settings{
		Theme:               DefaultLightTheme,
		PreferredLightTheme: DefaultLightTheme,
		PreferredDarkTheme:  DefaultDarkTheme,
		SearchLayout:        "grid",
		ShowFilenames:       true,
		ConfirmDelete:       true,
		ReducedMotion:       false,
	}
}

type UpdateSettingsRequest struct {
	Theme               *string `json:"theme"`
	PreferredLightTheme *string `json:"preferred_light_theme"`
	PreferredDarkTheme  *string `json:"preferred_dark_theme"`
	SearchLayout        *string `json:"search_layout"`
	ShowFilenames       *bool   `json:"show_filenames"`
	ConfirmDelete       *bool   `json:"confirm_delete"`
	ReducedMotion       *bool   `json:"reduced_motion"`
}

func ValidateThemeID(id string) (string, error) {
	cleaned := strings.ToLower(strings.TrimSpace(id))
	if !themeIDPattern.MatchString(cleaned) {
		return "", fmt.Errorf("invalid theme id %q (use lowercase letters, digits, hyphens, or underscores, max 64 chars)", id)
	}
	return cleaned, nil
}

func ValidateSearchLayout(layout string) (string, error) {
	cleaned := strings.ToLower(strings.TrimSpace(layout))
	switch cleaned {
	case "grid", "full":
		return cleaned, nil
	default:
		return "", fmt.Errorf("invalid search_layout %q (must be 'grid' or 'full')", layout)
	}
}
