# AGENTS.md — MemoryBox Guide for AI Agents

MemoryBox is a lightweight, self-hosted picture manager built for a homelab. It uses a **Go** backend, a **React + TypeScript** frontend (served via Nginx), and **PostgreSQL 17**, deployed with Docker Compose. There is **no user authentication** by design (homelab use).

## Core Features & Routes

| Route | Purpose |
| --- | --- |
| `/` | Most recent photos, paginated by **25** results per page (`?page=N`). Uses thumbnails for fast browsing. |
| `/upload` | Dedicated drag-and-drop / multi-file photo uploader with live progress and optional title, description, and tags. |
| `/photos/<short-uid>/show` | Full-resolution photo viewer with 1:1 lightbox, download/open-original links, editable title (**max 250 chars**), description (**max 2000 chars**), and tags (**max 25 per photo**), metadata display, and delete. |
| `/search` | Search by title, description, tags, or all fields (plus exact multi-tag AND filters). Displays results at **full resolution**, paginated by **25** results per page, with a Large Grid / Full Width toggle. |
| `/settings` | Persistent settings stored in Postgres and cached in `localStorage` for zero-flash loads: active theme, remembered light/dark pair, default search layout, show filenames on untitled photos, delete confirmation, and reduced motion. |

### Key API Endpoints

All API routes live under `/api/` (proxied by Nginx from the frontend port):

- `GET /api/health` — checks Postgres connectivity
- `POST /api/photos` — multipart upload (`file` or `files`, max **64** files per request, optional `title`, `description`, `tags`)
- `POST /api/photos/upload` — flexible / iOS Shortcut upload (accepts `multipart/form-data` with **any** file field name such as `Converted Image`, or raw binary image body with optional metadata in query params / `X-Filename` header; leaves `POST /api/photos` unchanged)
- `GET /api/photos?page=1&limit=25` — recent photos (paginated)
- `GET /api/photos/search?q=&scope=all&tag=&page=1&limit=25` — trigram-indexed search
- `GET /api/photos/{uid}` — metadata for one photo
- `PATCH` / `PUT /api/photos/{uid}` — update `title` (≤250), `description` (≤2000), `tags` (≤25)
- `DELETE /api/photos/{uid}` — delete photo record, files on disk, and orphaned tags
- `GET /api/photos/{uid}/image` — serve full-resolution original (`?download=1` for attachment)
- `GET /api/photos/{uid}/thumb` — serve thumbnail (falls back to original if unavailable)
- `GET /api/tags?q=&limit=50` — tags with photo counts
- `GET /api/settings` & `PATCH` / `PUT /api/settings` — read/update persisted app settings

## Architecture & Defaults

- `backend/` — Go server (`cmd/server/main.go`), `pgxpool` Postgres access (`internal/repo/`), embedded SQL migrations (`internal/db/migrations/`), disk storage (`internal/storage/`), HTTP handlers (`internal/handler/`).
- `frontend/` — React 19 + Vite + TypeScript SPA served by Nginx (`frontend/nginx.conf`), which proxies `/api/` to `http://backend:8080/api/`.
- `docker-compose.yml` — runs `postgres`, `backend`, and `frontend` with healthchecks and two persistent named volumes:
  - `postgres_data` → `/var/lib/postgresql/data` (all photo metadata, tags, and settings)
  - `photo_data` → `/data/photos` (all original full-resolution photos and thumbnails)
- **Default ports** (chosen to avoid collisions on the host machine, where `3000`, `3001`, `8000`, and `8080` are used by other services):
  - Frontend (web UI + proxied `/api`): host `3030` → container `80`
  - Backend API direct: host `8090` → container `8080`
  - Postgres: internal only (`5432`)

## Critical: Data Safety, Upgrades & Migrations

> **STOP AND WARN THE USER** before making or recommending any change that could recreate, rename, orphan, or delete persistent Docker volumes (`postgres_data` or `photo_data`). Data loss may be acceptable in rare cases, **but only with the user's explicit, informed confirmation.**

Follow these rules whenever changing the database, storage, or Docker setup:

1. **Warn explicitly about volume recreation / data loss risks** — Changes that risk data loss or orphaned volumes include:
   - Renaming the Compose project name or named volumes (`postgres_data`, `photo_data`).
   - Changing volume mount paths (`/var/lib/postgresql/data`, `/data/photos`).
   - Major PostgreSQL version upgrades (e.g., `postgres:17-alpine` → `postgres:18-alpine`), which require a dump/restore or `pg_upgrade` and will refuse to boot or risk corrupting an incompatible data directory.
   - Running `docker compose down -v`, `docker volume rm`, or destructive `DROP TABLE` / `TRUNCATE` statements.
   - Changing password/database env vars against an already-initialized Postgres volume (Postgres ignores `POSTGRES_*` init vars on existing volumes, which can break connectivity if mismatched).
   When any of these are unavoidable or requested, clearly state what data is at risk, how to back it up first, and wait for confirmation before proceeding.

2. **Migrate existing data as much as possible**:
   - **Never edit an already-applied migration** in `backend/internal/db/migrations/`. The runner records applied filenames in `schema_migrations` and skips them. Always add a **new numbered file** (e.g., `003_add_feature.sql`).
   - Write migrations to be **additive, idempotent, and backward-compatible** (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS ... DEFAULT ...`, backfill `UPDATE` statements) so existing photos, titles, descriptions, tags, and settings survive upgrades automatically.
   - For **storage changes**, keep reading existing `stored_path` / `thumb_path` values from the database rather than assuming a new path layout, and never delete or overwrite existing user files during migrations unless explicitly backed up and verified.
   - Standard upgrades should use `docker compose up -d --build` (preserves volumes). **Never** run `docker compose down -v` against a real or populated stack; if testing with throwaway volumes, use an isolated project name (e.g., `docker compose -p memorybox-test ...`).

## Conventions for Common Changes

- **Adding or modifying themes**:
  - Themes live in `frontend/src/themes/presets/*.ts` and are **auto-discovered** by Vite (`import.meta.glob` in `frontend/src/themes/index.ts`).
  - Do **not** add a central hardcoded theme list or restrict theme IDs to an enum on the backend — the backend validates theme IDs generically with `^[a-z0-9][a-z0-9_-]{0,63}$`.
  - Keep `frontend/src/themes/README.md` up to date if `ThemeDefinition` or `ThemeTokens` changes.
- **UIDs and file storage**:
  - Public URL short UIDs (`10` chars `[a-z0-9]`) are **decoupled** from on-disk filenames (128-bit random hex keys in `internal/storage/storage.go`).
  - Keep atomic no-overwrite creation (`os.Link` for originals, `O_CREATE|O_EXCL` for thumbnails) so rare UID collisions can never overwrite an existing photo's file.
- **Validation & API changes**:
  - Always enforce limits (`title` ≤ 250, `description` ≤ 2000, `tags` ≤ 25, files per upload ≤ 64, upload size, allowed image MIME sniffing) on the **Go backend**, not just the frontend.
  - Keep API endpoints under `/api/` so Nginx proxies them cleanly without extra config.

## Verification Checklist

After making changes, run the relevant checks:

```bash
# Backend
cd backend && go vet ./... && go test ./...

# Frontend
cd frontend && npm run build

# Compose config check
docker compose config --quiet
```

If running a Docker smoke test with temporary data, isolate it with a separate project name and ports so you never touch the user's live volumes or running containers:

```bash
APP_PORT=3099 BACKEND_PORT=8099 docker compose -p memorybox-test up -d --build
# ...run checks...
docker compose -p memorybox-test down -v
```
