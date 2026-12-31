import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Check, TriangleAlert, X } from 'lucide-react';
import type { RootState } from '../../app/store';
import { removeToast, type Toast } from './toastSlice';
import './toast.css';

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useDispatch();
  const [leaving, setLeaving] = useState(false);
  const failed = toast.kind === 'error';

  return (
    <div
      className={`ts ts-${toast.kind}${leaving ? ' ts-out' : ''}`}
      role={failed ? 'alert' : 'status'}
      onAnimationEnd={(e) => {
        if (e.animationName === 'ts-leave') dispatch(removeToast(toast.id));
        if (e.animationName === 'ts-time') setLeaving(true);
      }}
    >
      <i>{failed ? <TriangleAlert size={17} /> : <Check size={17} strokeWidth={3} />}</i>
      <p>
        <b>{toast.title ?? (failed ? "That didn't work" : 'Saved')}</b>
        {toast.message && <span>{toast.message}</span>}
      </p>
      <button type="button" aria-label="Dismiss" onClick={() => setLeaving(true)}><X size={15} /></button>
      {/* the bar is also the timer, so hovering pauses both */}
      <u />
    </div>
  );
}

export default function Toaster() {
  const toasts = useSelector((state: RootState) => state.toast);
  return (
    <div className="ts-stack">
      {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} />)}
    </div>
  );
}
