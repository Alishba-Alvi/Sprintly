import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../../app/store';
import { removeToast, type Toast } from './toastSlice';

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useDispatch();

  useEffect(() => {
    const timer = setTimeout(() => dispatch(removeToast(toast.id)), 4000);
    return () => clearTimeout(timer);
  }, [dispatch, toast.id]);

  return (
    <button
      type="button"
      onClick={() => dispatch(removeToast(toast.id))}
      style={{
        padding: '12px 16px',
        borderRadius: 6,
        border: 0,
        color: '#fff',
        font: 'inherit',
        textAlign: 'left',
        cursor: 'pointer',
        background: toast.kind === 'error' ? '#b42318' : '#067647',
      }}
    >
      {toast.message}
    </button>
  );
}

export default function Toaster() {
  const toasts = useSelector((state: RootState) => state.toast);
  return (
    <div
      aria-live="polite"
      style={{ position: 'fixed', right: 16, bottom: 16, display: 'grid', gap: 8, maxWidth: 'calc(100vw - 32px)', zIndex: 1000 }}
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
