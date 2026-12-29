package repo

import (
	"context"
	"fmt"
	"strconv"

	"memorybox/internal/model"
)

func (r *PhotoRepo) GetSettings(ctx context.Context) (model.Settings, error) {
	s := model.DefaultSettings()
	rows, err := r.pool.Query(ctx, `SELECT key, value FROM app_settings`)
	if err != nil {
		return s, fmt.Errorf("query settings: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var key, val string
		if err := rows.Scan(&key, &val); err != nil {
			return s, fmt.Errorf("scan setting: %w", err)
		}
		switch key {
		case "theme":
			if val != "" {
				s.Theme = val
			}
		case "preferred_light_theme":
			if val != "" {
				s.PreferredLightTheme = val
			}
		case "preferred_dark_theme":
			if val != "" {
				s.PreferredDarkTheme = val
			}
		case "search_layout":
			if val == "grid" || val == "full" {
				s.SearchLayout = val
			}
		case "show_filenames":
			if parsed, err := strconv.ParseBool(val); err == nil {
				s.ShowFilenames = parsed
			}
		case "confirm_delete":
			if parsed, err := strconv.ParseBool(val); err == nil {
				s.ConfirmDelete = parsed
			}
		case "reduced_motion":
			if parsed, err := strconv.ParseBool(val); err == nil {
				s.ReducedMotion = parsed
			}
		}
	}
	if err := rows.Err(); err != nil {
		return s, fmt.Errorf("iterate settings: %w", err)
	}
	return s, nil
}

func (r *PhotoRepo) UpdateSettings(ctx context.Context, updates map[string]string) (model.Settings, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return model.Settings{}, fmt.Errorf("begin settings tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	for key, val := range updates {
		_, err := tx.Exec(ctx, `
			INSERT INTO app_settings (key, value, updated_at)
			VALUES ($1, $2, NOW())
			ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
		`, key, val)
		if err != nil {
			return model.Settings{}, fmt.Errorf("upsert setting %q: %w", key, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return model.Settings{}, fmt.Errorf("commit settings tx: %w", err)
	}
	return r.GetSettings(ctx)
}
