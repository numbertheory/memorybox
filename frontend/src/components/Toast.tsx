import { useEffect } from 'react';

interface ToastProps {
  message: string;
  kind?: 'success' | 'error' | 'info';
  onDone: () => void;
}

export function Toast({ message, kind = 'info', onDone }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 3000);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="toast-container" role="status" aria-live="polite">
      <div className={`toast ${kind}`}>{message}</div>
    </div>
  );
}
