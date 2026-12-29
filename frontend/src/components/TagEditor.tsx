import { useRef, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { MAX_TAG_LENGTH, MAX_TAGS_PER_PHOTO } from '../types';

interface TagEditorProps {
  tags: string[];
  onChange: (next: string[]) => void;
  maxTags?: number;
  placeholder?: string;
  suggestions?: string[];
  id?: string;
}

function normalizeTag(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function TagEditor({
  tags,
  onChange,
  maxTags = MAX_TAGS_PER_PHOTO,
  placeholder = 'Add tag and press Enter…',
  suggestions = [],
  id,
}: TagEditorProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const commitTags = (rawInput: string) => {
    const parts = rawInput
      .split(',')
      .map(normalizeTag)
      .filter(Boolean);
    if (parts.length === 0) return;

    const next = [...tags];
    let err = '';
    for (const part of parts) {
      if (part.length > MAX_TAG_LENGTH) {
        err = `Tags must be at most ${MAX_TAG_LENGTH} characters.`;
        continue;
      }
      if (next.includes(part)) continue;
      if (next.length >= maxTags) {
        err = `Maximum of ${maxTags} tags allowed.`;
        break;
      }
      next.push(part);
    }
    setError(err);
    onChange(next);
    setDraft('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTags(draft);
    } else if (e.key === 'Backspace' && draft === '' && tags.length > 0) {
      setError('');
      onChange(tags.slice(0, -1));
    }
  };

  const removeTag = (tag: string) => {
    setError('');
    onChange(tags.filter((t) => t !== tag));
  };

  const availableSuggestions = suggestions
    .filter((s) => !tags.includes(s))
    .slice(0, 10);

  return (
    <div>
      <div
        className="tag-editor"
        onClick={() => inputRef.current?.focus()}
      >
        {tags.map((tag) => (
          <span key={tag} className="tag-chip">
            <span>{tag}</span>
            <button
              type="button"
              className="tag-remove"
              onClick={(e) => {
                e.stopPropagation();
                removeTag(tag);
              }}
              aria-label={`Remove tag ${tag}`}
            >
              <X size={13} />
            </button>
          </span>
        ))}

        {tags.length < maxTags && (
          <input
            ref={inputRef}
            id={id}
            type="text"
            className="tag-editor-input"
            value={draft}
            placeholder={tags.length === 0 ? placeholder : 'Add another…'}
            onChange={(e) => {
              const val = e.target.value;
              if (val.includes(',')) {
                commitTags(val);
              } else {
                setDraft(val);
                if (error) setError('');
              }
            }}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              if (draft.trim()) commitTags(draft);
            }}
          />
        )}
      </div>

      {error && (
        <div style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '0.3rem' }}>
          {error}
        </div>
      )}

      {availableSuggestions.length > 0 && tags.length < maxTags && (
        <div className="tag-suggestions">
          {availableSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="tag-chip interactive"
              onClick={() => commitTags(s)}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
