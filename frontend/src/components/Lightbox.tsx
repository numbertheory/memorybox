import { useEffect, useState } from 'react';
import { Download, Maximize2, Minimize2, X } from 'lucide-react';
import type { Photo } from '../types';

interface LightboxProps {
  photo: Photo;
  onClose: () => void;
}

export function Lightbox({ photo, onClose }: LightboxProps) {
  const [actualSize, setActualSize] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const label = photo.title || photo.original_filename;

  return (
    <div className="lightbox-overlay" role="dialog" aria-modal="true" aria-label={label}>
      <div className="lightbox-toolbar">
        <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <strong>{label}</strong>
          {photo.width > 0 && photo.height > 0 && (
            <span style={{ opacity: 0.7, marginLeft: '0.65rem', fontSize: '0.84rem' }}>
              {photo.width} × {photo.height}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
          <button
            type="button"
            className="lightbox-btn"
            onClick={() => setActualSize((v) => !v)}
          >
            {actualSize ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{actualSize ? 'Fit Screen' : '1:1 Full Size'}</span>
          </button>
          <a
            href={`${photo.image_url}?download=1`}
            className="lightbox-btn"
            download
          >
            <Download size={15} />
            <span>Download</span>
          </a>
          <button type="button" className="lightbox-btn" onClick={onClose} aria-label="Close viewer">
            <X size={16} />
            <span>Close</span>
          </button>
        </div>
      </div>

      <div
        className={`lightbox-body${actualSize ? ' actual-size' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <img
          src={photo.image_url}
          alt={label}
          className={actualSize ? 'actual' : 'fit'}
          onClick={() => setActualSize((v) => !v)}
          style={{ cursor: actualSize ? 'zoom-out' : 'zoom-in' }}
        />
      </div>
    </div>
  );
}
