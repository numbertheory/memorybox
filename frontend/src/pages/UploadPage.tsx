import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ImagePlus, Trash2, Upload, XCircle } from 'lucide-react';
import { formatFileSize, listTags, uploadSinglePhoto } from '../api';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_FILES_PER_UPLOAD,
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

type SequenceMode = 'number' | 'letter' | 'emoji';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

// Single-codepoint, widely supported emoji so rune counts stay predictable across platforms.
const TITLE_EMOJIS = [
  '🌅', '🌄', '🌇', '🌆', '🌃', '🌉', '🌌', '⭐', '🌟', '🌙',
  '☀️', '🌈', '🔥', '💧', '🌊', '❄️', '🍀', '🌿', '🌸', '🌺',
  '🌻', '🌷', '🍁', '🌵', '🌲', '🌴', '🍄', '📷', '🎞️', '🎨',
  '✨', '💫', '🎈', '🎉', '🎧', '🎸', '📚', '☕', '🍵', '🍕',
  '🍰', '🍓', '🍑', '🍋', '🚗', '🚲', '✈️', '⛵', '🏔️', '🏝️',
  '🏕️', '🗽', '🏠', '🐱', '🐶', '🦊', '🐼', '🦋', '🐢', '🦉',
  '🐬', '💎', '🧭', '🔮',
];

function indexToLetters(index: number): string {
  let n = index;
  let result = '';
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

function shuffledEmojis(): string[] {
  const pool = [...TITLE_EMOJIS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function buildSequencedTitle(baseTitle: string, suffix: string): string {
  const trimmed = baseTitle.trim();
  if (!trimmed) return '';
  if (!suffix) return trimmed;
  const suffixRunes = Array.from(suffix).length;
  const maxBase = Math.max(0, MAX_TITLE_LENGTH - 1 - suffixRunes);
  const baseRunes = Array.from(trimmed);
  const clipped = baseRunes.length > maxBase ? baseRunes.slice(0, maxBase).join('').trimEnd() : trimmed;
  return clipped ? `${clipped} ${suffix}` : suffix;
}

export function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueNotice, setQueueNotice] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [appendSequence, setAppendSequence] = useState(false);
  const [sequenceMode, setSequenceMode] = useState<SequenceMode>('number');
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

    const currentPending = queueRef.current.filter((item) => item.status !== 'done').length;
    let remaining = MAX_FILES_PER_UPLOAD - currentPending;
    let skippedForLimit = 0;

    const additions: QueueItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!ACCEPTED_TYPES.includes(file.type) && !file.type.startsWith('image/')) {
        continue;
      }
      if (remaining <= 0) {
        skippedForLimit++;
        continue;
      }
      additions.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'queued',
        progress: 0,
      });
      remaining--;
    }

    if (skippedForLimit > 0) {
      setQueueNotice(
        `Maximum of ${MAX_FILES_PER_UPLOAD} photos per batch. ${skippedForLimit} extra file${skippedForLimit === 1 ? ' was' : 's were'} not added.`,
      );
    } else {
      setQueueNotice('');
    }

    if (additions.length > 0) {
      setQueue((prev) => [...prev, ...additions]);
    }
  };

  const removeItem = (id: string) => {
    setQueueNotice('');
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
    if (pending.length > MAX_FILES_PER_UPLOAD) {
      setQueueNotice(`You can upload at most ${MAX_FILES_PER_UPLOAD} photos at once.`);
      return;
    }

    setQueueNotice('');
    setUploading(true);
    const emojiPool = sequenceMode === 'emoji' ? shuffledEmojis() : [];
    const baseTitle = title.trim();

    for (let i = 0; i < pending.length; i++) {
      const item = pending[i];
      let resolvedTitle = baseTitle;
      if (appendSequence && baseTitle) {
        const suffix =
          sequenceMode === 'number'
            ? String(i + 1)
            : sequenceMode === 'letter'
              ? indexToLetters(i)
              : emojiPool[i % emojiPool.length];
        resolvedTitle = buildSequencedTitle(baseTitle, suffix);
      }

      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 0, error: undefined } : q)),
      );
      try {
        const photo = await uploadSinglePhoto(
          item.file,
          { title: resolvedTitle, description, tags },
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

  const trimmedTitle = title.trim();
  const sampleBase = trimmedTitle || 'Photo';
  const sequencePreview =
    sequenceMode === 'number'
      ? [0, 1, 2].map((i) => buildSequencedTitle(sampleBase, String(i + 1)))
      : sequenceMode === 'letter'
        ? [0, 1, 2].map((i) => buildSequencedTitle(sampleBase, indexToLetters(i)))
        : ['🌅', '🌿', '✨'].map((em) => buildSequencedTitle(sampleBase, em));

  // Map each queued/error item to its 0-based position for live per-item preview.
  const pendingIndexById = new Map<string, number>();
  let nextPendingIdx = 0;
  for (const item of queue) {
    if (item.status === 'queued' || item.status === 'error') {
      pendingIndexById.set(item.id, nextPendingIdx++);
    }
  }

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
          You can select up to {MAX_FILES_PER_UPLOAD} photos at once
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

          <div className="title-sequence-controls">
            <label className="sequence-checkbox">
              <input
                type="checkbox"
                checked={appendSequence}
                onChange={(e) => setAppendSequence(e.target.checked)}
              />
              <span>Add sequence to each title</span>
            </label>

            {appendSequence && (
              <div className="sequence-options">
                <div className="scope-pills" role="group" aria-label="Title sequence style">
                  <button
                    type="button"
                    className={`scope-pill${sequenceMode === 'number' ? ' active' : ''}`}
                    onClick={() => setSequenceMode('number')}
                  >
                    1, 2, 3
                  </button>
                  <button
                    type="button"
                    className={`scope-pill${sequenceMode === 'letter' ? ' active' : ''}`}
                    onClick={() => setSequenceMode('letter')}
                  >
                    A, B, C
                  </button>
                  <button
                    type="button"
                    className={`scope-pill${sequenceMode === 'emoji' ? ' active' : ''}`}
                    onClick={() => setSequenceMode('emoji')}
                  >
                    Random Emoji
                  </button>
                </div>

                <span className="sequence-preview">
                  {trimmedTitle
                    ? `Preview: ${sequencePreview.join(', ')}…`
                    : `Enter a title to preview (e.g. ${sequencePreview.join(', ')}…)`}
                </span>
              </div>
            )}
          </div>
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

      {queueNotice && (
        <div className="error-banner" role="alert" style={{ marginBottom: 0 }}>
          {queueNotice}
        </div>
      )}

      {queue.length > 0 && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <strong>
              {queuedCount > 0
                ? `${queuedCount} / ${MAX_FILES_PER_UPLOAD} photo${queuedCount === 1 ? '' : 's'} queued`
                : `${queue.length} photo${queue.length === 1 ? '' : 's'} uploaded`}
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
                    {item.status === 'queued' && appendSequence && trimmedTitle && (
                      <>
                        {' · '}
                        {sequenceMode === 'emoji'
                          ? `Title: "${trimmedTitle} [emoji]"`
                          : `Title: "${buildSequencedTitle(
                              trimmedTitle,
                              sequenceMode === 'number'
                                ? String((pendingIndexById.get(item.id) ?? 0) + 1)
                                : indexToLetters(pendingIndexById.get(item.id) ?? 0),
                            )}"`}
                      </>
                    )}
                    {item.status === 'uploading' && ` · ${item.progress}%`}
                    {item.status === 'done' && item.photo && (
                      <>
                        {` · Uploaded (${item.photo.uid})`}
                        {item.photo.title ? ` · "${item.photo.title}"` : ''}
                      </>
                    )}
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
