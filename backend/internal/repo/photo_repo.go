package repo

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"memorybox/internal/model"
)

var ErrNotFound = errors.New("photo not found")

type PhotoRepo struct {
	pool *pgxpool.Pool
}

func NewPhotoRepo(pool *pgxpool.Pool) *PhotoRepo {
	return &PhotoRepo{pool: pool}
}

type SearchParams struct {
	Query string
	Scope string // "all", "title", "description", "tags"
	Tags  []string
	Page  int
	Limit int
}

func (r *PhotoRepo) Create(ctx context.Context, p *model.Photo) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	err = tx.QueryRow(ctx, `
		INSERT INTO photos (
			uid, title, description, original_filename,
			stored_path, thumb_path, content_type, size_bytes, width, height
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		RETURNING id, created_at, updated_at
	`,
		p.UID, p.Title, p.Description, p.OriginalFilename,
		p.StoredPath, p.ThumbPath, p.ContentType, p.SizeBytes, p.Width, p.Height,
	).Scan(&p.ID, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return fmt.Errorf("insert photo: %w", err)
	}

	if err := syncPhotoTags(ctx, tx, p.ID, p.Tags); err != nil {
		return err
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit create photo: %w", err)
	}
	p.PopulateURLs()
	return nil
}

func (r *PhotoRepo) GetByUID(ctx context.Context, uid string) (*model.Photo, error) {
	var p model.Photo
	err := r.pool.QueryRow(ctx, `
		SELECT id, uid, title, description, original_filename,
		       stored_path, thumb_path, content_type, size_bytes, width, height,
		       created_at, updated_at
		FROM photos
		WHERE uid = $1
	`, uid).Scan(
		&p.ID, &p.UID, &p.Title, &p.Description, &p.OriginalFilename,
		&p.StoredPath, &p.ThumbPath, &p.ContentType, &p.SizeBytes, &p.Width, &p.Height,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("query photo by uid: %w", err)
	}

	tagsMap, err := r.fetchTagsByPhotoIDs(ctx, []int64{p.ID})
	if err != nil {
		return nil, err
	}
	p.Tags = tagsMap[p.ID]
	p.PopulateURLs()
	return &p, nil
}

func (r *PhotoRepo) ListRecent(ctx context.Context, page, limit int) (model.PaginatedPhotos, error) {
	page, limit, offset := normalizePagination(page, limit)

	var total int64
	if err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM photos`).Scan(&total); err != nil {
		return model.PaginatedPhotos{}, fmt.Errorf("count photos: %w", err)
	}

	rows, err := r.pool.Query(ctx, `
		SELECT id, uid, title, description, original_filename,
		       stored_path, thumb_path, content_type, size_bytes, width, height,
		       created_at, updated_at
		FROM photos
		ORDER BY created_at DESC, id DESC
		LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		return model.PaginatedPhotos{}, fmt.Errorf("list recent photos: %w", err)
	}
	defer rows.Close()

	items, err := r.scanPhotosWithTags(ctx, rows)
	if err != nil {
		return model.PaginatedPhotos{}, err
	}

	return model.PaginatedPhotos{
		Items:      items,
		Total:      total,
		Page:       page,
		Limit:      limit,
		TotalPages: calcTotalPages(total, limit),
	}, nil
}

func (r *PhotoRepo) Search(ctx context.Context, params SearchParams) (model.PaginatedPhotos, error) {
	page, limit, offset := normalizePagination(params.Page, params.Limit)

	var whereClauses []string
	var args []any
	argIdx := 1

	q := strings.TrimSpace(params.Query)
	if q != "" {
		pattern := "%" + escapeLike(q) + "%"
		switch params.Scope {
		case "title":
			whereClauses = append(whereClauses, fmt.Sprintf("p.title ILIKE $%d ESCAPE '\\'", argIdx))
			args = append(args, pattern)
			argIdx++
		case "description":
			whereClauses = append(whereClauses, fmt.Sprintf("p.description ILIKE $%d ESCAPE '\\'", argIdx))
			args = append(args, pattern)
			argIdx++
		case "tags":
			whereClauses = append(whereClauses, fmt.Sprintf(
				"EXISTS (SELECT 1 FROM photo_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.photo_id = p.id AND t.name ILIKE $%d ESCAPE '\\')",
				argIdx,
			))
			args = append(args, pattern)
			argIdx++
		default:
			whereClauses = append(whereClauses, fmt.Sprintf(`(
				p.title ILIKE $%d ESCAPE '\'
				OR p.description ILIKE $%d ESCAPE '\'
				OR EXISTS (
					SELECT 1 FROM photo_tags pt
					JOIN tags t ON t.id = pt.tag_id
					WHERE pt.photo_id = p.id AND t.name ILIKE $%d ESCAPE '\'
				)
			)`, argIdx, argIdx, argIdx))
			args = append(args, pattern)
			argIdx++
		}
	}

	// Exact multi-tag filter (AND semantics: photo must match all specified tags)
	for _, tag := range params.Tags {
		whereClauses = append(whereClauses, fmt.Sprintf(
			"EXISTS (SELECT 1 FROM photo_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.photo_id = p.id AND t.name = $%d)",
			argIdx,
		))
		args = append(args, tag)
		argIdx++
	}

	whereSQL := ""
	if len(whereClauses) > 0 {
		whereSQL = "WHERE " + strings.Join(whereClauses, " AND ")
	}

	countQuery := "SELECT COUNT(*) FROM photos p " + whereSQL
	var total int64
	if err := r.pool.QueryRow(ctx, countQuery, args...).Scan(&total); err != nil {
		return model.PaginatedPhotos{}, fmt.Errorf("count search photos: %w", err)
	}

	listQuery := fmt.Sprintf(`
		SELECT p.id, p.uid, p.title, p.description, p.original_filename,
		       p.stored_path, p.thumb_path, p.content_type, p.size_bytes, p.width, p.height,
		       p.created_at, p.updated_at
		FROM photos p
		%s
		ORDER BY p.created_at DESC, p.id DESC
		LIMIT $%d OFFSET $%d
	`, whereSQL, argIdx, argIdx+1)
	listArgs := append(append([]any{}, args...), limit, offset)

	rows, err := r.pool.Query(ctx, listQuery, listArgs...)
	if err != nil {
		return model.PaginatedPhotos{}, fmt.Errorf("search photos: %w", err)
	}
	defer rows.Close()

	items, err := r.scanPhotosWithTags(ctx, rows)
	if err != nil {
		return model.PaginatedPhotos{}, err
	}

	return model.PaginatedPhotos{
		Items:      items,
		Total:      total,
		Page:       page,
		Limit:      limit,
		TotalPages: calcTotalPages(total, limit),
	}, nil
}

func (r *PhotoRepo) UpdateMetadata(ctx context.Context, uid string, title *string, description *string, tags *[]string) (*model.Photo, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var p model.Photo
	err = tx.QueryRow(ctx, `
		SELECT id, uid, title, description, original_filename,
		       stored_path, thumb_path, content_type, size_bytes, width, height,
		       created_at, updated_at
		FROM photos
		WHERE uid = $1
		FOR UPDATE
	`, uid).Scan(
		&p.ID, &p.UID, &p.Title, &p.Description, &p.OriginalFilename,
		&p.StoredPath, &p.ThumbPath, &p.ContentType, &p.SizeBytes, &p.Width, &p.Height,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("lock photo for update: %w", err)
	}

	newTitle := p.Title
	if title != nil {
		newTitle = *title
	}
	newDesc := p.Description
	if description != nil {
		newDesc = *description
	}

	err = tx.QueryRow(ctx, `
		UPDATE photos
		SET title = $1, description = $2, updated_at = NOW()
		WHERE id = $3
		RETURNING title, description, updated_at
	`, newTitle, newDesc, p.ID).Scan(&p.Title, &p.Description, &p.UpdatedAt)
	if err != nil {
		return nil, fmt.Errorf("update photo metadata: %w", err)
	}

	if tags != nil {
		if err := syncPhotoTags(ctx, tx, p.ID, *tags); err != nil {
			return nil, err
		}
		p.Tags = *tags
	} else {
		rows, err := tx.Query(ctx, `
			SELECT t.name
			FROM photo_tags pt
			JOIN tags t ON t.id = pt.tag_id
			WHERE pt.photo_id = $1
			ORDER BY t.name ASC
		`, p.ID)
		if err != nil {
			return nil, fmt.Errorf("fetch photo tags: %w", err)
		}
		for rows.Next() {
			var name string
			if err := rows.Scan(&name); err != nil {
				rows.Close()
				return nil, fmt.Errorf("scan tag: %w", err)
			}
			p.Tags = append(p.Tags, name)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return nil, fmt.Errorf("iterate tags: %w", err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit update photo: %w", err)
	}
	p.PopulateURLs()
	return &p, nil
}

func (r *PhotoRepo) DeleteByUID(ctx context.Context, uid string) (*model.Photo, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var p model.Photo
	err = tx.QueryRow(ctx, `
		DELETE FROM photos
		WHERE uid = $1
		RETURNING id, uid, stored_path, thumb_path
	`, uid).Scan(&p.ID, &p.UID, &p.StoredPath, &p.ThumbPath)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("delete photo: %w", err)
	}

	// Prune tags no longer referenced by any photo.
	_, err = tx.Exec(ctx, `
		DELETE FROM tags t
		WHERE NOT EXISTS (SELECT 1 FROM photo_tags pt WHERE pt.tag_id = t.id)
	`)
	if err != nil {
		return nil, fmt.Errorf("prune orphan tags: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit delete photo: %w", err)
	}
	return &p, nil
}

func (r *PhotoRepo) ListTags(ctx context.Context, query string, limit int) ([]model.TagCount, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	q := strings.TrimSpace(query)

	var rows pgx.Rows
	var err error
	if q != "" {
		pattern := "%" + escapeLike(q) + "%"
		rows, err = r.pool.Query(ctx, `
			SELECT t.name, COUNT(pt.photo_id) AS cnt
			FROM tags t
			JOIN photo_tags pt ON pt.tag_id = t.id
			WHERE t.name ILIKE $1 ESCAPE '\'
			GROUP BY t.id, t.name
			ORDER BY cnt DESC, t.name ASC
			LIMIT $2
		`, pattern, limit)
	} else {
		rows, err = r.pool.Query(ctx, `
			SELECT t.name, COUNT(pt.photo_id) AS cnt
			FROM tags t
			JOIN photo_tags pt ON pt.tag_id = t.id
			GROUP BY t.id, t.name
			ORDER BY cnt DESC, t.name ASC
			LIMIT $1
		`, limit)
	}
	if err != nil {
		return nil, fmt.Errorf("list tags: %w", err)
	}
	defer rows.Close()

	tags := make([]model.TagCount, 0)
	for rows.Next() {
		var tc model.TagCount
		if err := rows.Scan(&tc.Name, &tc.Count); err != nil {
			return nil, fmt.Errorf("scan tag count: %w", err)
		}
		tags = append(tags, tc)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate tags: %w", err)
	}
	return tags, nil
}

func (r *PhotoRepo) scanPhotosWithTags(ctx context.Context, rows pgx.Rows) ([]model.Photo, error) {
	items := make([]model.Photo, 0)
	ids := make([]int64, 0)

	for rows.Next() {
		var p model.Photo
		if err := rows.Scan(
			&p.ID, &p.UID, &p.Title, &p.Description, &p.OriginalFilename,
			&p.StoredPath, &p.ThumbPath, &p.ContentType, &p.SizeBytes, &p.Width, &p.Height,
			&p.CreatedAt, &p.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan photo: %w", err)
		}
		items = append(items, p)
		ids = append(ids, p.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate photos: %w", err)
	}

	if len(ids) == 0 {
		return items, nil
	}

	tagsMap, err := r.fetchTagsByPhotoIDs(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range items {
		items[i].Tags = tagsMap[items[i].ID]
		items[i].PopulateURLs()
	}
	return items, nil
}

func (r *PhotoRepo) fetchTagsByPhotoIDs(ctx context.Context, ids []int64) (map[int64][]string, error) {
	result := make(map[int64][]string, len(ids))
	rows, err := r.pool.Query(ctx, `
		SELECT pt.photo_id, t.name
		FROM photo_tags pt
		JOIN tags t ON t.id = pt.tag_id
		WHERE pt.photo_id = ANY($1)
		ORDER BY t.name ASC
	`, ids)
	if err != nil {
		return nil, fmt.Errorf("fetch tags batch: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var photoID int64
		var name string
		if err := rows.Scan(&photoID, &name); err != nil {
			return nil, fmt.Errorf("scan batch tag: %w", err)
		}
		result[photoID] = append(result[photoID], name)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate batch tags: %w", err)
	}
	return result, nil
}

func syncPhotoTags(ctx context.Context, tx pgx.Tx, photoID int64, tags []string) error {
	if _, err := tx.Exec(ctx, `DELETE FROM photo_tags WHERE photo_id = $1`, photoID); err != nil {
		return fmt.Errorf("clear photo tags: %w", err)
	}

	for _, name := range tags {
		var tagID int64
		err := tx.QueryRow(ctx, `
			INSERT INTO tags (name) VALUES ($1)
			ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
			RETURNING id
		`, name).Scan(&tagID)
		if err != nil {
			return fmt.Errorf("upsert tag %q: %w", name, err)
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO photo_tags (photo_id, tag_id) VALUES ($1, $2)
			ON CONFLICT DO NOTHING
		`, photoID, tagID); err != nil {
			return fmt.Errorf("link photo tag %q: %w", name, err)
		}
	}

	// Prune tags left unreferenced after update.
	if _, err := tx.Exec(ctx, `
		DELETE FROM tags t
		WHERE NOT EXISTS (SELECT 1 FROM photo_tags pt WHERE pt.tag_id = t.id)
	`); err != nil {
		return fmt.Errorf("prune orphan tags: %w", err)
	}
	return nil
}

func normalizePagination(page, limit int) (int, int, int) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = model.DefaultPageSize
	}
	if limit > model.MaxPageSize {
		limit = model.MaxPageSize
	}
	offset := (page - 1) * limit
	return page, limit, offset
}

func calcTotalPages(total int64, limit int) int {
	if total == 0 {
		return 1
	}
	return int(math.Ceil(float64(total) / float64(limit)))
}

func escapeLike(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, `%`, `\%`)
	s = strings.ReplaceAll(s, `_`, `\_`)
	return s
}
