import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

const PRIORITIES = [['', 'All priorities'], ['critical', 'Critical'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];

export function PriorityMenu({ value, counts, onChange }: { value: string; counts: Record<string, number>; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const close = () => { setOpen(false); box.current?.querySelector('button')?.focus(); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') return close();
    if (e.key === 'Tab') return setOpen(false);
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...box.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  };
  return (
    <div className="pm" ref={box} onKeyDown={onKeyDown}>
      <button type="button" className="pm-btn" data-p={value} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i />{PRIORITIES.find(([v]) => v === value)?.[1]}<ChevronDown size={15} />
      </button>
      {open && (
        <div className="pm-list" role="menu" aria-label="Filter by priority">
          {PRIORITIES.map(([v, label]) => (
            <button key={v} type="button" role="menuitemradio" aria-checked={v === value} data-p={v} onClick={() => { onChange(v); close(); }}>
              <i />{label}<span>{counts[v] ?? 0}</span><Check size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
