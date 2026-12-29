import { Link } from 'react-router-dom';
import type { Photo } from '../types';
import { formatDate } from '../api';
import { useSettings } from '../context/SettingsContext';

export function PhotoCard({ photo }: { photo: Photo }) {
  const { settings } = useSettings();
  const displayTitle = photo.title || (settings.show_filenames ? photo.original_filename : 'Untitled');

  return (
    <Link to={photo.show_url} className="photo-card">
      <div className="photo-card-thumb">
        <img
          src={photo.thumb_url}
          alt={displayTitle}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="photo-card-body">
        <h3 className={`photo-card-title${photo.title ? '' : ' untitled'}`}>
          {displayTitle}
        </h3>
        {photo.tags.length > 0 && (
          <div className="photo-card-tags">
            {photo.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="tag-chip">
                {tag}
              </span>
            ))}
            {photo.tags.length > 3 && (
              <span className="tag-chip">+{photo.tags.length - 3}</span>
            )}
          </div>
        )}
        <div className="photo-card-meta">
          <span>
            {photo.width > 0 && photo.height > 0 ? `${photo.width}×${photo.height}` : photo.uid}
          </span>
          <span>{formatDate(photo.created_at)}</span>
        </div>
      </div>
    </Link>
  );
}
