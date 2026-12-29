import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, Maximize2, Save, Trash2 } from 'lucide-react';
import {
  deletePhoto,
  formatDate,
  formatFileSize,
  getPhoto,
  listTags,
  updatePhoto,
} from '../api';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TAGS_PER_PHOTO,
  MAX_TITLE_LENGTH,
  type Photo,
} from '../types';
import { TagEditor } from '../components/TagEditor';
import { Lightbox } from '../components/Lightbox';
import { Toast } from '../components/Toast';
import { useSettings } from '../context/SettingsContext';

export function PhotoDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const navigate = useNavigate();
  const { settings } = useSettings();

  const [photo, setPhoto] = useState<Photo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    setLoading(true);
    setError('');
    setConfirmDelete(false);

    getPhoto(uid)
      .then((res) => {
        if (!active) return;
        setPhoto(res);
        setTitle(res.title);
        setDescription(res.description);
        setTags(res.tags);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Photo not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    listTags('', 25)
      .then((res) => {
        if (active) setTagSuggestions(res.map((t) => t.name));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [uid]);

  const isDirty = useMemo(() => {
    if (!photo) return false;
    if (title !== photo.title) return true;
    if (description !== photo.description) return true;
    if (tags.length !== photo.tags.length) return true;
    return tags.some((t, i) => t !== photo.tags[i]);
  }, [photo, title, description, tags]);

  const handleSave = async () => {
    if (!photo) return;
    setSaving(true);
    try {
      const updated = await updatePhoto(photo.uid, {
        title,
        description,
        tags,
      });
      setPhoto(updated);
      setTitle(updated.title);
      setDescription(updated.description);
      setTags(updated.tags);
      setToast({ message: 'Changes saved', kind: 'success' });
      listTags('', 25)
        .then((res) => setTagSuggestions(res.map((t) => t.name)))
        .catch(() => {});
    } catch (err: unknown) {
      setToast({
        message: err instanceof Error ? err.message : 'Failed to save changes',
        kind: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!photo) return;
    setDeleting(true);
    try {
      await deletePhoto(photo.uid);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setToast({
        message: err instanceof Error ? err.message : 'Failed to delete photo',
        kind: 'error',
      });
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="loading-state">Loading photo…</div>;
  }

  if (error || !photo) {
    return (
      <div className="empty-state">
        <h2 style={{ margin: 0 }}>Photo not found</h2>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          {error || 'This photo may have been deleted.'}
        </p>
        <Link to="/" className="btn btn-secondary" style={{ marginTop: '0.5rem' }}>
          <ArrowLeft size={16} />
          <span>Back to Recent</span>
        </Link>
      </div>
    );
  }

  const displayName = photo.title || photo.original_filename;

  return (
    <section>
      <div className="detail-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} />
            <span>Recent</span>
          </Link>
          <span style={{ color: 'var(--text-subtle)', fontSize: '0.85rem' }}>
            ID: <code>{photo.uid}</code>
          </span>
          {isDirty && <span className="unsaved-badge">Unsaved changes</span>}
        </div>

        <div className="detail-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setLightboxOpen(true)}
          >
            <Maximize2 size={15} />
            <span>Full Size</span>
          </button>
          <a
            href={photo.image_url}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <ExternalLink size={15} />
            <span>Open Original</span>
          </a>
          <a href={`${photo.image_url}?download=1`} className="btn btn-secondary btn-sm" download>
            <Download size={15} />
            <span>Download</span>
          </a>
        </div>
      </div>

      <div className="detail-layout">
        <div className="detail-image-panel">
          <div
            className="detail-image-frame"
            onClick={() => setLightboxOpen(true)}
            title="Click to inspect full resolution"
          >
            <img src={photo.image_url} alt={displayName} />
          </div>
        </div>

        <aside className="detail-sidebar">
          <div className="field">
            <div className="field-header">
              <label htmlFor="photo-title" className="field-label">
                Title
              </label>
              <span
                className={`char-counter${
                  title.length >= MAX_TITLE_LENGTH
                    ? ' at-limit'
                    : title.length >= MAX_TITLE_LENGTH - 25
                      ? ' near-limit'
                      : ''
                }`}
              >
                {title.length} / {MAX_TITLE_LENGTH}
              </span>
            </div>
            <input
              id="photo-title"
              type="text"
              className="input"
              maxLength={MAX_TITLE_LENGTH}
              placeholder="Give this photo a title…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <div className="field-header">
              <label htmlFor="photo-description" className="field-label">
                Description
              </label>
              <span
                className={`char-counter${
                  description.length >= MAX_DESCRIPTION_LENGTH
                    ? ' at-limit'
                    : description.length >= MAX_DESCRIPTION_LENGTH - 150
                      ? ' near-limit'
                      : ''
                }`}
              >
                {description.length} / {MAX_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="photo-description"
              className="textarea"
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder="Write a description for this photo…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ minHeight: 150 }}
            />
          </div>

          <div className="field">
            <div className="field-header">
              <label htmlFor="photo-tags" className="field-label">
                Tags
              </label>
              <span className={`char-counter${tags.length >= MAX_TAGS_PER_PHOTO ? ' at-limit' : ''}`}>
                {tags.length} / {MAX_TAGS_PER_PHOTO}
              </span>
            </div>
            <TagEditor
              id="photo-tags"
              tags={tags}
              onChange={setTags}
              suggestions={tagSuggestions}
            />
            {photo.tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.35rem' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', marginRight: '0.2rem' }}>
                  Browse:
                </span>
                {photo.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/search?tag=${encodeURIComponent(tag)}`}
                    className="tag-chip interactive"
                    style={{ fontSize: '0.75rem', padding: '0.14rem 0.5rem' }}
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || !isDirty}
          >
            <Save size={16} />
            <span>{saving ? 'Saving…' : isDirty ? 'Save Changes' : 'Saved'}</span>
          </button>

          <div className="meta-grid">
            <span className="meta-key">Filename</span>
            <span className="meta-value">{photo.original_filename}</span>

            <span className="meta-key">Resolution</span>
            <span className="meta-value">
              {photo.width > 0 && photo.height > 0
                ? `${photo.width} × ${photo.height} px`
                : 'Unknown'}
            </span>

            <span className="meta-key">Size</span>
            <span className="meta-value">{formatFileSize(photo.size_bytes)}</span>

            <span className="meta-key">Type</span>
            <span className="meta-value">{photo.content_type}</span>

            <span className="meta-key">Uploaded</span>
            <span className="meta-value">{formatDate(photo.created_at)}</span>

            <span className="meta-key">Updated</span>
            <span className="meta-value">{formatDate(photo.updated_at)}</span>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (settings.confirm_delete) {
                  setConfirmDelete(true);
                } else {
                  void handleDelete();
                }
              }}
              disabled={deleting}
            >
              <Trash2 size={15} />
              <span>{deleting ? 'Deleting…' : 'Delete Photo'}</span>
            </button>
          ) : (
            <div className="delete-confirm">
              <span>Permanently delete this photo and its stored file?</span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {lightboxOpen && <Lightbox photo={photo} onClose={() => setLightboxOpen(false)} />}
      {toast && (
        <Toast message={toast.message} kind={toast.kind} onDone={() => setToast(null)} />
      )}
    </section>
  );
}
