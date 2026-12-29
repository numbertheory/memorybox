import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Images, Upload } from 'lucide-react';
import { listRecentPhotos } from '../api';
import { PAGE_SIZE, type PaginatedPhotos } from '../types';
import { PhotoCard } from '../components/PhotoCard';
import { Pagination } from '../components/Pagination';

export function RecentPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [data, setData] = useState<PaginatedPhotos | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listRecentPhotos(pageParam, PAGE_SIZE)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load recent photos');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pageParam]);

  const handlePageChange = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(nextPage));
    }
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Recent Photos</h1>
          <p className="page-subtitle">
            {data
              ? data.total === 0
                ? 'No photos uploaded yet.'
                : `${data.total.toLocaleString()} photo${data.total === 1 ? '' : 's'} total · Page ${data.page} of ${data.total_pages}`
              : 'Loading your latest uploads…'}
          </p>
        </div>

        <Link to="/upload" className="btn btn-primary">
          <Upload size={16} />
          <span>Upload Photos</span>
        </Link>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading photos…</div>
      ) : data && data.items.length === 0 ? (
        <div className="empty-state">
          <div className="dropzone-icon">
            <Images size={24} />
          </div>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Your MemoryBox is empty</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', maxWidth: 420 }}>
            Upload your first photos to start building your homelab gallery.
          </p>
          <Link to="/upload" className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
            <Upload size={16} />
            <span>Go to Uploader</span>
          </Link>
        </div>
      ) : data ? (
        <>
          <div className="photo-grid">
            {data.items.map((photo) => (
              <PhotoCard key={photo.uid} photo={photo} />
            ))}
          </div>

          <Pagination
            page={data.page}
            totalPages={data.total_pages}
            onPageChange={handlePageChange}
          />
        </>
      ) : null}
    </section>
  );
}
