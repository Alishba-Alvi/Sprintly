import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../app/api';
import './commandPalette.css';

interface SearchResults {
  projects: { id: string; key: string; name: string }[];
  issues: { id: string; key: string; title: string; projectId: string }[];
}

const searchApi = api.injectEndpoints({
  endpoints: (builder) => ({
    search: builder.query<SearchResults, string>({
      query: (q) => ({ url: 'search', params: { q } }),
      keepUnusedDataFor: 0,
    }),
  }),
});

interface Item {
  id: string;
  label: string;
  hint: string;
  to: string;
}

function Palette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId: string }>();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text]);

  const { currentData, isFetching, isError } = searchApi.useSearchQuery(query);

  const actions: Item[] = [
    ...(projectId
      ? [{ id: 'new-issue', label: 'Create issue', hint: 'Action', to: `/projects/${projectId}/issues/new` }]
      : []),
    { id: 'new-project', label: 'Create project', hint: 'Action', to: '/dashboard?new=project' },
    { id: 'home', label: 'Go to dashboard', hint: 'Action', to: '/dashboard' },
  ];

  const items: Item[] = [
    ...actions.filter((a) => a.label.toLowerCase().includes(text.trim().toLowerCase())),
    ...(currentData?.projects ?? []).map((p) => ({
      id: p.id, label: p.name, hint: p.key, to: `/projects/${p.id}/board`,
    })),
    ...(currentData?.issues ?? []).map((i) => ({
      id: i.id, label: i.title, hint: i.key, to: `/projects/${i.projectId}/issues/${i.id}`,
    })),
  ];
  const current = Math.min(active, items.length - 1);

  const open = (item: Item) => {
    onClose();
    navigate(item.to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = (current + step + items.length) % items.length;
      setActive(next);
      document.getElementById(`cp-${items[next].id}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      open(items[current]);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="cp"
      aria-label="Command palette"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <input
        autoFocus
        className="cp-input"
        placeholder="Search projects and issues"
        value={text}
        onChange={(e) => { setText(e.target.value); setActive(0); }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded="true"
        aria-controls="cp-list"
        aria-activedescendant={items.length ? `cp-${items[current].id}` : undefined}
      />
      <ul className="cp-list" id="cp-list" role="listbox">
        {items.map((item, i) => (
          <li
            key={item.id}
            id={`cp-${item.id}`}
            role="option"
            aria-selected={i === current}
            onMouseMove={() => setActive(i)}
            onClick={() => open(item)}
          >
            <span>{item.label}</span>
            <small>{item.hint}</small>
          </li>
        ))}
      </ul>
      {isError && <p className="cp-note">Search failed. Check that the server is running.</p>}
      {!isError && !isFetching && !items.length && <p className="cp-note">No matches. Try another word or an issue key.</p>}
    </dialog>
  );
}

export function CommandPalette() {
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return isOpen ? <Palette onClose={() => setOpen(false)} /> : null;
}
