import { useEffect, useRef } from 'react';
import { Trash } from '@phosphor-icons/react';

/** A modal "are you sure" on top of the issue panel. Cancel is focused first. */
export function ConfirmDialog({ title, text, action, cancelLabel = 'Cancel', onConfirm, onCancel }: { title: string; text: string; action: string; cancelLabel?: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="cf" aria-label={title}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onCancel(); }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onCancel(); }}>
      <div>
        <i aria-hidden="true"><Trash size={18} /></i>
        <h2>{title}</h2>
        <p>{text}</p>
        <footer>
          <button type="button" autoFocus onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className="cf-go" onClick={onConfirm}>{action}</button>
        </footer>
      </div>
    </dialog>
  );
}
