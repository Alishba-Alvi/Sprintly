import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, CheckSquare, Lightning, Bug, MagnifyingGlass } from '@phosphor-icons/react';
import type { Issue } from '../../app/api';
import './searchBox.css';

const TYPES = { task: CheckSquare, bug: Bug, story: Bookmark, epic: Lightning } as Record<string, typeof Bug>;

/** Marks the part of a title that matches what was typed. */
function Match({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query) : -1;
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

export function SearchBox({ issues, projects }: { issues: Issue[]; projects: { id: string; name: string }[] }) {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = query.trim().toLowerCase();
  const found = (q
    ? issues.filter((i) => `${i.key} ${i.title}`.toLowerCase().includes(q))
    : [...issues].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  ).slice(0, 6);
  const places = projects.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 5);
  // Projects come first, then issues, as one list for the arrow keys.
  const results = [
    ...places.map((p) => ({ id: p.id, to: `/projects/${p.id}/board` })),
    ...found.map((i) => ({ id: i.id, to: `/projects/${i.projectId}/issues/${i.id}` })),
  ];
  const current = Math.min(active, results.length - 1);

  // Ctrl+K (Cmd+K on a Mac) jumps to search from anywhere. "/" stays with the board's own filter.
  useEffect(() => {
    const jump = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('dialog')) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', jump);
    return () => window.removeEventListener('keydown', jump);
  }, []);

  const go = (to: string) => {
    setQuery('');
    input.current?.blur();
    navigate(to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return input.current?.blur();
    if (e.key === 'Enter' && results[current]) return go(results[current].to);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault();
      setActive((current + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length);
    }
  };

  return (
    <div className="sx nv-text">
      <label className="sx-field">
        <MagnifyingGlass size={16} />
        <input ref={input} role="combobox" aria-label="Search projects and issues" aria-expanded={open} aria-controls="sx-list"
          aria-activedescendant={open && results[current] ? `sx-${results[current].id}` : undefined}
          placeholder="Search or jump to" autoComplete="off" value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onFocus={() => { setActive(0); setOpen(true); }} onBlur={() => setOpen(false)} onKeyDown={onKeyDown} />
        <kbd>{open ? 'Esc' : 'Ctrl K'}</kbd>
      </label>

      {open && (
        // Keeping focus on the input lets a click on a result land before the panel closes.
        <div className="sx-panel" onMouseDown={(e) => e.preventDefault()}>
          <div id="sx-list" role="listbox">
            {places.length > 0 && <p className="sx-title" role="presentation">Projects</p>}
            {places.map((p, n) => (
              <div key={p.id} id={`sx-${p.id}`} role="option" aria-selected={n === current} className="sx-item"
                onMouseEnter={() => setActive(n)} onClick={() => go(results[n].to)}>
                <span className="sx-type project">{p.name.charAt(0).toUpperCase()}</span>
                <span className="sx-text"><strong><Match text={p.name} query={q} /></strong></span>
              </div>
            ))}
            {found.length > 0 && <p className="sx-title" role="presentation">{q ? 'Issues' : 'Recently updated'}</p>}
            {found.map((i, k) => {
              const n = places.length + k;
              const Icon = TYPES[i.type] ?? CheckSquare;
              return (
                <div key={i.id} id={`sx-${i.id}`} role="option" aria-selected={n === current} className="sx-item"
                  onMouseEnter={() => setActive(n)} onClick={() => go(results[n].to)}>
                  <span className={`sx-type ${i.type}`}><Icon size={14} weight="fill" /></span>
                  <span className="sx-text">
                    <strong><Match text={i.title} query={q} /></strong>
                    <small>{i.key} in {projects.find((p) => p.id === i.projectId)?.name}</small>
                  </span>
                  <em className={`sx-status ${i.status}`}>{i.status.replace(/_/g, ' ')}</em>
                </div>
              );
            })}
          </div>
          {!results.length && <p className="sx-none">{q ? `Nothing matches “${query.trim()}”.` : 'Projects and issues you create will show up here.'}</p>}
          <footer><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span></footer>
        </div>
      )}
    </div>
  );
}
