CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS photos (
    id                BIGSERIAL PRIMARY KEY,
    uid               VARCHAR(16) NOT NULL UNIQUE,
    title             VARCHAR(250) NOT NULL DEFAULT '',
    description       VARCHAR(2000) NOT NULL DEFAULT '',
    original_filename VARCHAR(255) NOT NULL,
    stored_path       TEXT NOT NULL,
    thumb_path        TEXT NOT NULL DEFAULT '',
    content_type      VARCHAR(100) NOT NULL,
    size_bytes        BIGINT NOT NULL,
    width             INT NOT NULL DEFAULT 0,
    height            INT NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tags (
    id   BIGSERIAL PRIMARY KEY,
    name VARCHAR(64) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS photo_tags (
    photo_id BIGINT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    tag_id   BIGINT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (photo_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_photos_created_at_desc ON photos (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_photos_title_trgm ON photos USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_photos_description_trgm ON photos USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tags_name_trgm ON tags USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_photo_tags_tag_id ON photo_tags (tag_id, photo_id);
