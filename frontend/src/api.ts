import type { AppSettings, PaginatedPhotos, Photo, SearchScope, TagCount } from './types';
import { PAGE_SIZE } from './types';

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    // ignore JSON parse failure
  }
  return `Request failed (${res.status})`;
}

export async function listRecentPhotos(page = 1, limit = PAGE_SIZE): Promise<PaginatedPhotos> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  const res = await fetch(`/api/photos?${params.toString()}`);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

export async function getPhoto(uid: string): Promise<Photo> {
  const res = await fetch(`/api/photos/${encodeURIComponent(uid)}`);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

export async function updatePhoto(
  uid: string,
  payload: { title?: string; description?: string; tags?: string[] },
): Promise<Photo> {
  const res = await fetch(`/api/photos/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

export async function deletePhoto(uid: string): Promise<void> {
  const res = await fetch(`/api/photos/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
}

export async function searchPhotos(opts: {
  q?: string;
  scope?: SearchScope;
  tags?: string[];
  page?: number;
  limit?: number;
}): Promise<PaginatedPhotos> {
  const params = new URLSearchParams();
  if (opts.q && opts.q.trim()) params.set('q', opts.q.trim());
  if (opts.scope && opts.scope !== 'all') params.set('scope', opts.scope);
  if (opts.tags && opts.tags.length > 0) {
    for (const tag of opts.tags) {
      params.append('tag', tag);
    }
  }
  params.set('page', String(opts.page ?? 1));
  params.set('limit', String(opts.limit ?? PAGE_SIZE));

  const res = await fetch(`/api/photos/search?${params.toString()}`);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

export async function listTags(q = '', limit = 50): Promise<TagCount[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (q.trim()) params.set('q', q.trim());
  const res = await fetch(`/api/tags?${params.toString()}`);
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  const data = (await res.json()) as { items: TagCount[] };
  return data.items ?? [];
}

export async function getSettings(): Promise<AppSettings> {
  const res = await fetch('/api/settings');
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const res = await fetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res));
  }
  return res.json();
}

export function uploadSinglePhoto(
  file: File,
  metadata: { title?: string; description?: string; tags?: string[] },
  onProgress?: (percent: number) => void,
): Promise<Photo> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata.title?.trim()) formData.append('title', metadata.title.trim());
    if (metadata.description?.trim()) formData.append('description', metadata.description.trim());
    if (metadata.tags && metadata.tags.length > 0) {
      formData.append('tags', metadata.tags.join(','));
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/photos');

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as Photo);
        } catch {
          reject(new Error('Invalid response from server'));
        }
      } else {
        try {
          const errObj = JSON.parse(xhr.responseText) as { error?: string };
          reject(new Error(errObj.error || `Upload failed (${xhr.status})`));
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(formData);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
