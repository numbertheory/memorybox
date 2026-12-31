# MemoryBox

A lightweight, self-hosted picture manager for your homelab built with a **Go** backend, **React + TypeScript** frontend, and **PostgreSQL** for persistent metadata and fast trigram search.

## Features

- **Recent gallery (`/`)** — Most recently uploaded photos, paginated by 25 results per page.
- **Dedicated uploader (`/upload`)** — Drag-and-drop or multi-file upload with live progress and optional title, description, and tags.
- **Full-resolution photo page (`/photos/<short-uid>/show`)** — Displays the original full-resolution image with a 1:1 lightbox viewer, editable title (max 250 chars), description (max 2000 chars), tags (max 25 per photo), file metadata, download, and delete.
- **Full-resolution search (`/search`)** — Search across tags, title, and description (or narrow by field / exact tag filters), displaying full-resolution photos paginated by 25 results per page with a gallery / full-width toggle.
- **Light & dark mode + 12 themes (`/settings`)** — Choose from classic and creative themes (Daylight, Obsidian, Nord, Solarized Light, Mocha, Dracula, Red Darkroom, Matcha Paper, Cyanotype, Golden Hour, Polaroid Cream, Bioluminescence) plus persistent display preferences saved to PostgreSQL.
- **Easy custom themes** — Drop a single `.ts` file into [`frontend/src/themes/presets/`](frontend/src/themes/presets/) and MemoryBox auto-discovers it on build (see [`frontend/src/themes/README.md`](frontend/src/themes/README.md)).
- **Simple upload API** — Designed for easy homelab scripting and automation (no authentication required).

## Quick Start (Docker Compose)

1. Optionally copy `.env.example` to `.env` to customize ports, upload size limit, or Postgres credentials:
   ```bash
   cp .env.example .env
   ```

2. Build and start the stack:
   ```bash
   docker compose up -d --build
   ```

3. Open MemoryBox in your browser:
   - Web UI (and proxied `/api`): `http://localhost:3030`
   - Backend API directly: `http://localhost:8090`

Data is persisted in two Docker volumes:
- `postgres_data` — PostgreSQL database
- `photo_data` — Original full-resolution images and generated thumbnails

## Backend API Examples

### Upload a single photo
```bash
curl -X POST http://localhost:3030/api/photos \
  -F "file=@/path/to/photo.jpg" \
  -F "title=Sunset over the coast" \
  -F "description=Taken from the overlook on Sunday evening." \
  -F "tags=sunset,coast,travel"
```

### Upload multiple photos at once
```bash
curl -X POST http://localhost:3030/api/photos \
  -F "files=@photo1.jpg" \
  -F "files=@photo2.png" \
  -F "tags=batch,homelab"
```

### Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check (pings Postgres) |
| `POST` | `/api/photos` | Multipart upload (`file` or `files`, max 64 per request, optional `title`, `description`, `tags`) |
| `POST` | `/api/photos/upload` | Flexible / iOS Shortcut upload (multipart with any field name such as `Converted Image`, or raw binary body with optional query params `title`, `description`, `tags`, `filename`) |
| `GET` | `/api/photos?page=1&limit=25` | List recent photos (paginated) |
| `GET` | `/api/photos/search?q=&scope=all&tag=&page=1&limit=25` | Search by title, description, and/or tags |
| `GET` | `/api/photos/{uid}` | Get photo metadata |
| `PATCH` / `PUT` | `/api/photos/{uid}` | Update `title` (≤250), `description` (≤2000), `tags` (≤25) |
| `DELETE` | `/api/photos/{uid}` | Delete photo record and stored files |
| `GET` | `/api/photos/{uid}/image` | Serve full-resolution original image (`?download=1` to download) |
| `GET` | `/api/photos/{uid}/thumb` | Serve thumbnail image |
| `GET` | `/api/tags?q=&limit=50` | List tags with usage counts |
| `GET` | `/api/settings` | Get saved app settings & active theme |
| `PATCH` / `PUT` | `/api/settings` | Save theme and display preferences |

## Local Development

```bash
# Backend
cd backend && go test ./... && go run ./cmd/server

# Frontend
cd frontend && npm install && npm run dev
```
