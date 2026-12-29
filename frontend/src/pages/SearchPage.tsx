import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, LayoutGrid, Maximize2, Rows3, Search, X } from 'lucide-react';
import { formatDate, listTags, searchPhotos } from '../api';
import {
  PAGE_SIZE,
  type PaginatedPhotos,
  type Photo,
  type SearchScope,
  type TagCount,
} from '../types';
import { Pagination } from '../components/Pagination';
import { Lightbox } from '../components/Lightbox';
import { useSettings } from '../context/SettingsContext';

const SCOPES: Array<{ value: SearchScope; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'title', label: 'Title' },
  { value: 'description', label: 'Description' },
  { value: 'tags', label: 'Tags' },
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = searchParams.get('q') ?? '';
  const urlScopeRaw = searchParams.get('scope') ?? 'all';
  const urlScope: SearchScope =
    urlScopeRaw === 'title' || urlScopeRaw === 'description' || urlScopeRaw === 'tags'
      ? urlScopeRaw
      : 'all';
  const urlTags = searchParams.getAll('tag').filter(Boolean);
  const urlPage = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const { settings } = useSettings();
  const [draftQuery, setDraftQuery] = useState(urlQuery);
  const [draftScope, setDraftScope] = useState<SearchScope>(urlScope);
  const [tagDraft, setTagDraft] = useState('');
  const [fullWidth, setFullWidth] = useState(settings.search_layout === 'full');

  useEffect(() => {
    setFullWidth(settings.search_layout === 'full');
  }, [settings.search_layout]);

  const [data, setData] = useState<PaginatedPhotos | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [popularTags, setPopularTags] = useState<TagCount[]>([]);
  const [lightboxPhoto, setLightboxPhoto] = useState<Photo | null>(null);

  useEffect(() => {
    setDraftQuery(urlQuery);
    setDraftScope(urlScope);
  }, [urlQuery, urlScope]);

  useEffect(() => {
    listTags('', 24)
      .then(setPopularTags)
      .catch(() => {});
  }, []);

  const urlTagsKey = urlTags.join('\u0000');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    searchPhotos({
      q: urlQuery,
      scope: urlScope,
      tags: urlTags,
      page: urlPage,
      limit: PAGE_SIZE,
    })
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Search failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery, urlScope, urlTagsKey, urlPage]);

  const applyParams = (opts: {
    q?: string;
    scope?: SearchScope;
    tags?: string[];
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const q = (opts.q ?? urlQuery).trim();
    const scope = opts.scope ?? urlScope;
    const tags = opts.tags ?? urlTags;
    const page = opts.page ?? 1;

    if (q) next.set('q', q);
    if (scope !== 'all') next.set('scope', scope);
    for (const tag of tags) {
      next.append('tag', tag);
    }
    if (page > 1) next.set('page', String(page));

    setSearchParams(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const pendingTag = tagDraft.trim().toLowerCase();
    const nextTags =
      pendingTag && !urlTags.includes(pendingTag) ? [...urlTags, pendingTag] : urlTags;
    if (pendingTag) setTagDraft('');
    applyParams({ q: draftQuery, scope: draftScope, tags: nextTags, page: 1 });
  };

  const toggleTag = (tag: string) => {
    const normalized = tag.trim().toLowerCase();
    if (!normalized) return;
    const exists = urlTags.includes(normalized);
    const nextTags = exists ? urlTags.filter((t) => t !== normalized) : [...urlTags, normalized];
    applyParams({ tags: nextTags, page: 1 });
  };

  const addTagFilter = () => {
    const normalized = tagDraft.trim().toLowerCase();
    if (!normalized) return;
    setTagDraft('');
    if (!urlTags.includes(normalized)) {
      applyParams({ tags: [...urlTags, normalized], page: 1 });
    }
  };

  const hasActiveFilters = Boolean(urlQuery || urlTags.length > 0 || urlScope !== 'all');

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Search</h1>
          <p className="page-subtitle">
            Search across tags, titles, and descriptions — results load at full resolution.
          </p>
        </div>
      </div>

      <form className="search-panel" onSubmit={handleSubmit}>
        <div className="search-bar-row">
          <div className="search-input-wrap">
            <Search size={17} className="search-input-icon" />
            <input
              type="text"
              className="input"
              placeholder="Search title, description, or tags…"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
            />
          </div>

          <div className="scope-pills" role="group" aria-label="Search field">
            {SCOPES.map((s) => (
              <button
                key={s.value}
                type="button"
                className={`scope-pill${draftScope === s.value ? ' active' : ''}`}
                onClick={() => {
                  setDraftScope(s.value);
                  applyParams({ q: draftQuery, scope: s.value, page: 1 });
                }}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button type="submit" className="btn btn-primary">
            <Search size={16} />
            <span>Search</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <input
            type="text"
            className="input"
            style={{ maxWidth: 240, padding: '0.4rem 0.7rem', fontSize: '0.85rem' }}
            placeholder="Filter by exact tag…"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addTagFilter();
              }
            }}
          />
          {tagDraft.trim() && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={addTagFilter}>
              Add Tag
            </button>
          )}

          {urlTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="tag-chip active"
              onClick={() => toggleTag(tag)}
              style={{ cursor: 'pointer' }}
            >
              <span>#{tag}</span>
              <X size={13} />
            </button>
          ))}

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setDraftQuery('');
                setDraftScope('all');
                setTagDraft('');
                setSearchParams(new URLSearchParams());
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        {popularTags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', marginRight: '0.25rem' }}>
              Tags:
            </span>
            {popularTags.map((t) => {
              const active = urlTags.includes(t.name);
              return (
                <button
                  key={t.name}
                  type="button"
                  className={`tag-chip interactive${active ? ' active' : ''}`}
                  onClick={() => toggleTag(t.name)}
                >
                  {t.name}{' '}
                  <span style={{ opacity: 0.65, fontSize: '0.72rem' }}>{t.count}</span>
                </button>
              );
            })}
          </div>
        )}
      </form>

      {error && <div className="error-banner">{error}</div>}

      <div className="search-meta-bar">
        <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          {data
            ? `${data.total.toLocaleString()} result${data.total === 1 ? '' : 's'} · Page ${data.page} of ${data.total_pages}`
            : 'Searching…'}
        </span>

        <div className="scope-pills" role="group" aria-label="Result layout">
          <button
            type="button"
            className={`scope-pill${!fullWidth ? ' active' : ''}`}
            onClick={() => setFullWidth(false)}
            title="Large grid"
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            className={`scope-pill${fullWidth ? ' active' : ''}`}
            onClick={() => setFullWidth(true)}
            title="Full width"
          >
            <Rows3 size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Searching photos…</div>
      ) : data && data.items.length === 0 ? (
        <div className="empty-state">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>No matching photos</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Try another keyword, search scope, or remove a tag filter.
          </p>
        </div>
      ) : data ? (
        <>
          <div className={`search-results-grid${fullWidth ? ' single-column' : ''}`}>
            {data.items.map((photo) => {
              const label = photo.title || photo.original_filename;
              return (
                <article key={photo.uid} className="search-result-card">
                  <div
                    className="search-result-media"
                    onClick={() => setLightboxPhoto(photo)}
                    title="Click to inspect 1:1 full size"
                  >
                    <img
                      src={photo.image_url}
                      alt={label}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>

                  <div className="search-result-body">
                    <div className="search-result-header">
                      <Link to={photo.show_url} className="search-result-title">
                        {label}
                      </Link>
                      <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setLightboxPhoto(photo)}
                          title="Inspect 1:1 full size"
                        >
                          <Maximize2 size={14} />
                        </button>
                        <Link
                          to={photo.show_url}
                          className="btn btn-secondary btn-sm"
                          title="Open photo page"
                        >
                          <ExternalLink size={14} />
                          <span>Details</span>
                        </Link>
                      </div>
                    </div>

                    {photo.description && (
                      <p className="search-result-desc">{photo.description}</p>
                    )}

                    {photo.tags.length > 0 && (
                      <div className="photo-card-tags">
                        {photo.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            className={`tag-chip interactive${urlTags.includes(tag) ? ' active' : ''}`}
                            onClick={() => toggleTag(tag)}
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="photo-card-meta">
                      <span>
                        {photo.width > 0 && photo.height > 0
                          ? `${photo.width} × ${photo.height} px`
                          : photo.uid}
                      </span>
                      <span>{formatDate(photo.created_at)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={data.page}
            totalPages={data.total_pages}
            onPageChange={(nextPage) => {
              applyParams({ page: nextPage });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      ) : null}

      {lightboxPhoto && (
        <Lightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
      )}
    </section>
  );
}
