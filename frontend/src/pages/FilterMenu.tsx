import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

type Props = { label: string; icon: ReactNode; value: string; options: [string, string][]; onChange: (v: string) => void };

/** Same look and keyboard behaviour as the priority menu. The first option is the "no filter" one. */
export function FilterMenu({ label, icon, value, options, onChange }: Props) {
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
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { e.stopPropagation(); return close(); }
    if (e.key === 'Tab') return setOpen(false);
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...box.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  };
  const current = options.find(([v]) => v === value)?.[1];
  return (
    <div className="pm fm" ref={box} onKeyDown={onKeyDown}>
      <button type="button" className="pm-btn" data-on={value ? true : undefined} aria-haspopup="menu" aria-expanded={open}
        aria-label={`${label}: ${current}`} onClick={() => setOpen(!open)}>
        {icon}<em>{current}</em><ChevronDown size={15} />
      </button>
      {open && (
        <div className="pm-list" role="menu" aria-label={label}>
          {options.map(([v, name]) => (
            <button key={v} type="button" role="menuitemradio" aria-checked={v === value} onClick={() => { onChange(v); close(); }}>
              <em>{name}</em><Check size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
