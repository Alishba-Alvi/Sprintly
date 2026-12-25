import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  useListIssuesQuery,
  useUpdateIssueMutation,
  useListSprintsQuery,
  useCreateSprintMutation,
  useChangeSprintMutation,
  type Issue,
  type Sprint,
} from '../app/api';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ErrorBanner } from '../components/ui/ErrorBanner';

import './backlog.css';

const RANK: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
const TONE: Record<string, string> = { done: '#5f7036', in_review: '#c08a2a', in_progress: '#a9532f', to_do: '#b9a98c' };
const words = (value: string) => value.replace(/_/g, ' ');
const day = (value: string) => new Date(`${value.slice(0, 10)}T00:00`);
const short = (value: string) => day(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
// Local calendar date, `ahead` days from today, as YYYY-MM-DD.
const iso = (ahead: number) => {
  const d = new Date();
  d.setDate(d.getDate() + ahead);
  return d.toLocaleDateString('en-CA');
};

function timing(s: Sprint) {
  const until = Math.round((day(s.status === 'active' ? s.endDate : s.startDate).getTime() - day(iso(0)).getTime()) / 86400000);
  if (s.status === 'active') return until < 0 ? `${-until} days overdue` : until === 0 ? 'ends today' : `${until} days left`;
  return until > 0 ? `starts in ${until} days` : 'ready to start';
}

export default function BacklogPage() {
  const { projectId = '' } = useParams();
  useDocumentTitle('Backlog');
  const { canWrite, isLead } = useProjectRole(projectId);
  const issues = useListIssuesQuery({ projectId, limit: 100 });
  const sprints = useListSprintsQuery(projectId);
  const [updateIssue] = useUpdateIssueMutation();
  const [createSprint, creating] = useCreateSprintMutation();
  const [changeSprint, changing] = useChangeSprintMutation();
  const [form, setForm] = useState<{ name: string; startDate: string; endDate: string } | null>(null);
  const [query, setQuery] = useState('');
  const [over, setOver] = useState<string | null>(null);
  const [dragged, setDragged] = useState<Issue | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; issue?: Issue; from?: string | null; id: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement).matches('input, textarea, select')) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const all = issues.data?.data ?? [];
  const open = (sprints.data ?? [])
    .filter((s) => s.status !== 'completed')
    .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active'));
  const hasActive = open.some((s) => s.status === 'active');
  const place = (id: string | null) => open.find((s) => s.id === id)?.name ?? 'Backlog';
  const matches = (i: Issue) => `${i.key} ${i.title}`.toLowerCase().includes(query.trim().toLowerCase());

  const move = async (issue: Issue, to: string | null, undoable = true) => {
    const from = issue.sprintId ?? null;
    if (from === to) return;
    setPending(issue.id);
    const result = await updateIssue({ projectId, issueId: issue.id, body: { sprintId: to } });
    setPending(null);
    setToast('error' in result
      ? { id: issue.id, text: `Could not move ${issue.key}. Try again.` }
      : { id: issue.id, text: `${issue.key} moved to ${place(to)}`, issue: undoable ? { ...issue, sprintId: to } : undefined, from });
  };

  const zone = (to: string | null) => ({
    className: over === (to ?? '') ? 'bl-zone over' : 'bl-zone',
    onDragOver: (e: React.DragEvent) => {
      if (!dragged) return;
      e.preventDefault();
      setOver(to ?? '');
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(null);
      if (dragged) move(dragged, to);
      setDragged(null);
    },
  });

  const rows = (items: Issue[], empty: string) => {
    const shown = items.filter(matches).sort((a, b) => (RANK[b.priority] ?? 0) - (RANK[a.priority] ?? 0));
    if (!shown.length) return <p className="bl-empty">{query && items.length ? 'Nothing matches your search.' : empty}</p>;
    return (
      <ul>
        {shown.map((issue) => (
          <li
            key={issue.id}
            data-type={issue.type}
            className={['bl-row', pending === issue.id && 'moving', toast?.id === issue.id && 'landed'].filter(Boolean).join(' ')}
            draggable={canWrite && !pending}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', issue.key);
              setDragged(issue);
            }}
            onDragEnd={() => {
              setDragged(null);
              setOver(null);
            }}
          >
            <span className="bl-prio" role="img" aria-label={`${issue.priority} priority`} title={`${issue.priority} priority`}>
              {[1, 2, 3, 4].map((n) => <i key={n} className={n <= (RANK[issue.priority] ?? 0) ? 'on' : ''} />)}
            </span>
            <Link to={`/projects/${projectId}/issues/${issue.id}`}>
              {issue.title}
              <small><b>{issue.type}</b> {issue.key}, {words(issue.status)}</small>
            </Link>
            {canWrite && (
              <select aria-label={`Move ${issue.key} to`} disabled={!!pending} value={issue.sprintId ?? ''} onChange={(e) => move(issue, e.target.value || null)}>
                <option value="">Backlog</option>
                {open.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
          </li>
        ))}
      </ul>
    );
  };

  const backlog = all.filter((i) => !i.sprintId && i.status !== 'done');

  return (
    <div className="bl">
      <h1 className="sr">Backlog</h1>
      {(issues.isError || sprints.isError) && <ErrorBanner message="Could not load the backlog." />}
      {(creating.isError || changing.isError) && <ErrorBanner message="That did not work. Check the dates and try again." />}

      <div className="bl-tools">
        <input ref={search} type="search" aria-label="Search issues" placeholder="Find an issue  ( / )" value={query} onChange={(e) => setQuery(e.target.value)} />
        {isLead && (
          <button type="button" className="bl-btn" aria-expanded={!!form} onClick={() => setForm(form ? null : { name: `Sprint ${(sprints.data?.length ?? 0) + 1}`, startDate: iso(0), endDate: iso(13) })}>
            {form ? 'Close' : 'New sprint'}
          </button>
        )}
      </div>

      {form && (
        <form
          className="bl-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const result = await createSprint({ projectId, ...form });
            if (!('error' in result)) setForm(null);
          }}
        >
          <label>Name<input required autoFocus maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Starts<input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
          <label>Ends<input required type="date" min={form.startDate} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
          <button className="bl-btn" disabled={creating.isLoading || !form.name.trim()}>Create sprint</button>
        </form>
      )}

      {issues.isLoading || sprints.isLoading ? (
        <p>Loading…</p>
      ) : (
        <div className="bl-grid">
          <section {...zone(null)} aria-label="Backlog">
            <div className="bl-head">
              <h2>Backlog</h2>
              <p>{backlog.length} waiting, highest priority first</p>
            </div>
            {rows(backlog, 'The backlog is clear. Everything is planned.')}
            {(issues.data?.total ?? 0) > 100 && <p className="bl-note">Only the first 100 issues of the project are shown.</p>}
          </section>

          <div className="bl-col">
            {open.map((s) => {
              const inside = all.filter((i) => i.sprintId === s.id);
              const done = inside.filter((i) => i.status === 'done').length;
              const urgent = inside.filter((i) => i.status !== 'done' && (RANK[i.priority] ?? 0) >= 3).length;
              const start = s.status === 'planned';
              return (
                <section key={s.id} data-s={s.status} {...zone(s.id)} aria-label={s.name}>
                  <div className="bl-head">
                    <h2>{s.name}</h2>
                    <p>{start ? 'Planned' : 'Active'}, {short(s.startDate)} to {short(s.endDate)}, {timing(s)}</p>
                    {isLead && (
                      <button
                        type="button"
                        className={start ? 'bl-btn' : 'bl-btn ghost'}
                        disabled={changing.isLoading || (start && (hasActive || !inside.length))}
                        onBlur={() => setConfirming(null)}
                        onClick={() => {
                          if (!start && confirming !== s.id) return setConfirming(s.id);
                          setConfirming(null);
                          changeSprint({ projectId, sprintId: s.id, action: start ? 'start' : 'complete' });
                        }}
                      >
                        {start ? 'Start sprint' : confirming === s.id ? `Confirm, ${inside.length - done} unfinished` : 'Complete sprint'}
                      </button>
                    )}
                  </div>
                  <div className="bl-meter" role="img" aria-label={`${done} of ${inside.length} done`}>
                    {Object.entries(TONE).map(([status, color]) => (
                      <i key={status} style={{ flexGrow: inside.filter((i) => i.status === status).length, background: color }} />
                    ))}
                  </div>
                  <p className="bl-note">
                    {done} of {inside.length} done{urgent > 0 && `, ${urgent} high priority open`}
                    {start && hasActive && '. Finish the active sprint to start this one'}
                  </p>
                  {rows(inside, 'Drag issues here to plan this sprint.')}
                </section>
              );
            })}
            {!open.length && <p className="bl-empty">No sprint yet. {isLead ? 'Create one, then drag issues into it.' : 'A project lead can create one.'}</p>}
          </div>
        </div>
      )}

      {toast && (
        <div className="bl-toast" role="status">
          {toast.text}
          {toast.issue && <button type="button" onClick={() => move(toast.issue!, toast.from ?? null, false)}>Undo</button>}
        </div>
      )}
    </div>
  );
}
