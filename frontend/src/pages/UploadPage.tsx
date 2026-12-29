import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ImagePlus, Trash2, Upload, XCircle } from 'lucide-react';
import { formatFileSize, listTags, uploadSinglePhoto } from '../api';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TAGS_PER_PHOTO,
  MAX_TITLE_LENGTH,
  type Photo,
} from '../types';
import { TagEditor } from '../components/TagEditor';

interface QueueItem {
  id: string;
  file: File;
  previewUrl: string;
  status: 'queued' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
  photo?: Photo;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);

  useEffect(() => {
    listTags('', 20)
      .then((res) => setTagSuggestions(res.map((t) => t.name)))
      .catch(() => {});
  }, []);

  // Revoke object URLs on unmount to avoid leaks.
  const queueRef = useRef(queue);
  queueRef.current = queue;
  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const additions: QueueItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!ACCEPTED_TYPES.includes(file.type) && !file.type.startsWith('image/')) {
        continue;
      }
      additions.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'queued',
        progress: 0,
      });
    }
    if (additions.length > 0) {
      setQueue((prev) => [...prev, ...additions]);
    }
  };

  const removeItem = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearCompleted = () => {
    setQueue((prev) => {
      for (const item of prev) {
        if (item.status === 'done') URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter((item) => item.status !== 'done');
    });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(e.dataTransfer.files);
  };

  const handleUploadAll = async () => {
    const pending = queue.filter((item) => item.status === 'queued' || item.status === 'error');
    if (pending.length === 0) return;

    setUploading(true);
    for (const item of pending) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 0, error: undefined } : q)),
      );
      try {
        const photo = await uploadSinglePhoto(
          item.file,
          { title, description, tags },
          (percent) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: percent } : q)),
            );
          },
        );
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'done', progress: 100, photo } : q,
          ),
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'error', error: msg } : q)),
        );
      }
    }
    setUploading(false);
  };

  const queuedCount = queue.filter((q) => q.status === 'queued' || q.status === 'error').length;
  const doneCount = queue.filter((q) => q.status === 'done').length;

  return (
    <section className="upload-container">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Upload Photos</h1>
          <p className="page-subtitle">
            Drop JPEG, PNG, GIF, or WebP files. Originals are preserved at full resolution.
          </p>
        </div>
      </div>

      <div
        className={`dropzone${dragOver ? ' dragover' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <div className="dropzone-icon">
          <ImagePlus size={26} />
        </div>
        <strong style={{ fontSize: '1.05rem' }}>
          Drag &amp; drop photos here, or click to select
        </strong>
        <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          You can select multiple photos at once
        </span>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ fontSize: '0.9rem', fontWeight: 650 }}>
          Optional details{' '}
          <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>
            (applied to uploaded photos — you can also edit individually later)
          </span>
        </div>

        <div className="field">
          <div className="field-header">
            <label htmlFor="upload-title" className="field-label">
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
            id="upload-title"
            type="text"
            className="input"
            maxLength={MAX_TITLE_LENGTH}
            placeholder="Optional title…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="field">
          <div className="field-header">
            <label htmlFor="upload-description" className="field-label">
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
            id="upload-description"
            className="textarea"
            maxLength={MAX_DESCRIPTION_LENGTH}
            placeholder="Optional description…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ minHeight: 84 }}
          />
        </div>

        <div className="field">
          <div className="field-header">
            <label htmlFor="upload-tags" className="field-label">
              Tags
            </label>
            <span className={`char-counter${tags.length >= MAX_TAGS_PER_PHOTO ? ' at-limit' : ''}`}>
              {tags.length} / {MAX_TAGS_PER_PHOTO}
            </span>
          </div>
          <TagEditor
            id="upload-tags"
            tags={tags}
            onChange={setTags}
            suggestions={tagSuggestions}
          />
        </div>
      </div>

      {queue.length > 0 && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <strong>
              {queue.length} photo{queue.length === 1 ? '' : 's'} selected
            </strong>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {doneCount > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={clearCompleted}
                  disabled={uploading}
                >
                  Clear Uploaded
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleUploadAll}
                disabled={uploading || queuedCount === 0}
              >
                <Upload size={16} />
                <span>
                  {uploading
                    ? 'Uploading…'
                    : queuedCount > 0
                      ? `Upload ${queuedCount} Photo${queuedCount === 1 ? '' : 's'}`
                      : 'All Uploaded'}
                </span>
              </button>
            </div>
          </div>

          <div className="upload-queue">
            {queue.map((item) => (
              <div key={item.id} className="upload-item">
                <img src={item.previewUrl} alt={item.file.name} className="upload-item-thumb" />

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.file.name}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {formatFileSize(item.file.size)}
                    {item.status === 'uploading' && ` · ${item.progress}%`}
                    {item.status === 'done' && item.photo && ` · Uploaded (${item.photo.uid})`}
                    {item.status === 'error' && (
                      <span style={{ color: 'var(--danger)' }}> · {item.error}</span>
                    )}
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-bar${item.status === 'done' ? ' done' : item.status === 'error' ? ' error' : ''}`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  {item.status === 'done' && item.photo ? (
                    <>
                      <CheckCircle2 size={18} style={{ color: 'var(--success)' }} />
                      <Link to={item.photo.show_url} className="btn btn-secondary btn-sm">
                        View
                      </Link>
                    </>
                  ) : item.status === 'error' ? (
                    <>
                      <XCircle size={18} style={{ color: 'var(--danger)' }} />
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeItem(item.id)}
                        disabled={uploading}
                        aria-label="Remove file"
                      >
                        <Trash2 size={15} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeItem(item.id)}
                      disabled={uploading}
                      aria-label="Remove file"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
