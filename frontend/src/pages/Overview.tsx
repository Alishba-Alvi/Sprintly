import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { CalendarDays, Check, ChevronDown, CircleCheck, ClipboardList, Eye, PartyPopper, Play, Folder, Hourglass, Plus, UserRoundX } from 'lucide-react';
import { api, useGetMyProjectsQuery, useListSprintsQuery, useTransitionIssueMutation, type Issue } from '../app/api';
import type { RootState } from '../app/store';
import { CountUp } from './Delight';
import './overview.css';

const STATUS = { to_do: 'Not started', in_progress: 'In progress', in_review: 'In review', done: 'Completed' } as const;
const KEYS = Object.keys(STATUS) as Issue['status'][];
// The one allowed next step for each status.
const NEXT = {
  to_do: ['in_progress', 'Start', Play],
  in_progress: ['in_review', 'Send to review', Eye],
  in_review: ['done', 'Mark done', Check],
} as const;
type Note = { text: string; kind: 'step' | 'done' | 'milestone' | 'error' };
const day = (v: string) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function Load({ id }: { id: string }) {
  api.useGetBoardQuery(id);
  useListSprintsQuery(id);
  return null;
}

export default function Overview() {
  const state = useSelector((s: RootState) => s);
  const me = state.auth.user?.id;
  const { data: projects, isLoading, isError, refetch } = useGetMyProjectsQuery();
  const [only, setOnly] = useState('');
  const [metric, setMetric] = useState(0);
  const [segment, setSegment] = useState<Issue['status'] | ''>('');
  const [transition, moving] = useTransitionIssueMutation();
  const [note, setNote] = useState<Note | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 4500);
    return () => clearTimeout(timer);
  }, [note]);
  const [weekAgo] = useState(() => Date.now() - 7 * 86400000);

  const rows = (projects ?? []).map((p) => ({
    ...p,
    issues: api.endpoints.getBoard.select(p.id)(state).data?.flatMap((c) => c.issues) ?? [],
    sprint: api.endpoints.listSprints.select(p.id)(state).data?.find((s) => s.status === 'active'),
  }));
  const shown = only ? rows.filter((r) => r.id === only) : rows;
  const issues = shown.flatMap((r) => r.issues);
  const recent = [...issues].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const count = (s: Issue['status']) => issues.filter((i) => i.status === s).length;
  const share = (s: Issue['status']) => (issues.length ? (count(s) / issues.length) * 100 : 0);
  const fresh = (list: Issue[]) => list.filter((i) => Date.parse(i.createdAt) >= weekAgo).length;
  const target = only || projects?.[0]?.id;

  const stats = [
    ['Total tasks', issues, ClipboardList],
    ['In progress', issues.filter((i) => i.status === 'in_progress'), Hourglass],
    ['Completed', issues.filter((i) => i.status === 'done'), CircleCheck],
    ['Unassigned', issues.filter((i) => !i.assigneeId && i.status !== 'done'), UserRoundX],
  ] as const;
  const [metricName, metricList] = stats[metric];
  const listed = recent.filter((i) => (segment ? i.status === segment : metricList.some((m) => m.id === i.id)));

  const percentDone = Math.round(share('done'));
  const [mark, message] =
    !issues.length ? [0, 'Add a task and the ring comes to life.']
    : percentDone === 100 ? [100, 'Everything is finished. Take a bow.']
    : percentDone >= 75 ? [75, 'The finish line is in sight.']
    : percentDone >= 50 ? [50, 'Past halfway. Keep the rhythm.']
    : percentDone >= 25 ? [25, 'A quarter done. You’ve got momentum.']
    : [0, 'Every finished task moves the ring.'];
  const toggle = (s: Issue['status']) => setSegment((current) => (current === s ? '' : s));

  async function advance(i: Issue) {
    if (i.status === 'done') return;
    const [status, label] = NEXT[i.status];
    try {
      await transition({ projectId: i.projectId, issueId: i.id, status }).unwrap();
    } catch {
      setNote({ kind: 'error', text: `Couldn’t update ${i.key}. You may only have view access.` });
      return;
    }
    if (status !== 'done') return setNote({ kind: 'step', text: `${i.key}: ${label.toLowerCase()} ✓` });
    const project = rows.find((r) => r.id === i.projectId);
    const total = project?.issues.length ?? 0;
    const done = (project?.issues.filter((x) => x.status === 'done' && x.id !== i.id).length ?? 0) + 1;
    const crossed = [1, 0.75, 0.5, 0.25].find((m) => done / total >= m && (done - 1) / total < m);
    setNote(
      crossed
        ? { kind: 'milestone', text: crossed === 1 ? `Every task in ${project!.name} is finished!` : `${project!.name} passed ${crossed * 100}%. Nice work.` }
        : { kind: 'done', text: `${i.key} finished. ${total - done} to go.` },
    );
  }

  return (
    <div className="ov">
      {projects?.map((p) => <Load key={p.id} id={p.id} />)}
      <header className="ov-head">
        <h1>Dashboard</h1>
        <button type="button" className="ov-pick" popoverTarget="ov-projects-menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const menu = document.getElementById('ov-projects-menu')!;
            menu.style.top = `${box.bottom + 6}px`;
            menu.style.left = `${Math.max(8, box.right - 232)}px`;
          }}>
          {rows.find((r) => r.id === only)?.name ?? 'All projects'}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
        <div id="ov-projects-menu" popover="auto" className="ov-menu">
          {[{ id: '', name: 'All projects', issues: rows.flatMap((r) => r.issues) }, ...rows].map((r, n) => (
            <button key={r.id} type="button" aria-pressed={only === r.id} popoverTarget="ov-projects-menu" popoverTargetAction="hide" onClick={() => setOnly(r.id)}>
              <i data-n={n % 4} aria-hidden="true" />
              <span>{r.name}</span>
              <small aria-label={`${r.issues.length} tasks`}>{r.issues.length}</small>
              <Check size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
        {target && <Link className="ov-btn main" to={`/projects/${target}/issues/new`}><Plus size={15} /> Create task</Link>}
        <Link className="ov-btn" to="/projects"><Plus size={15} /> Add project</Link>
      </header>
      {isError && <p role="alert">Couldn’t load your projects. <button type="button" onClick={() => refetch()}>Try again</button></p>}

      <div role="status" className="ov-note-slot">
        {note && (
          <p key={note.text} className={`ov-note ${note.kind}`}>
            <span>
              {note.kind === 'milestone' ? <PartyPopper size={16} /> : note.kind === 'error' ? '!' : <Check size={16} />}
              {(note.kind === 'done' || note.kind === 'milestone') && [0, 1, 2, 3, 4, 5].map((n) => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}
            </span>
            {note.text}
          </p>
        )}
      </div>

      <div className="ov-grid">
        <div className="ov-main">
          <ul className="ov-stats">
            {stats.map(([label, list, Icon]) => (
              <li key={label}>
                <button type="button" className="ov-card" aria-pressed={metric === stats.findIndex((x) => x[0] === label)}
                  title={label === 'Unassigned' ? 'Open tasks with no assignee. Click to list them.' : `Click to list ${label.toLowerCase()}`}
                  onClick={() => { setMetric(stats.findIndex((x) => x[0] === label)); setSegment(''); }}>
                  <span>{label}<Icon size={16} aria-hidden="true" /></span>
                  <strong><CountUp value={list.length} /></strong>
                  {fresh(list) > 0 && <small>+{fresh(list)} new this week</small>}
                </button>
              </li>
            ))}
          </ul>

          <section aria-label="Project overview">
            <h2>Project overview</h2>
            {isLoading && <p className="ov-none">Loading…</p>}
            {projects && !projects.length && <p className="ov-none">No projects yet. <Link to="/projects">Create your first</Link>.</p>}
            <div className="ov-projects">
              {shown.map((r) => {
                // Same scope as the sidebar: the active sprint if there is one.
                const scope = r.sprint ? r.issues.filter((i) => i.sprintId === r.sprint!.id) : r.issues;
                const done = scope.filter((i) => i.status === 'done').length;
                const percent = scope.length ? Math.round((done / scope.length) * 100) : 0;
                return (
                  <Link key={r.id} to={`/projects/${r.id}/board`} className={percent === 100 ? 'ov-folder complete' : 'ov-folder'}>
                    <Folder size={20} />
                    <strong>{r.name}</strong>
                    <small><CalendarDays size={12} /> {r.sprint ? `Sprint ends ${day(r.sprint.endDate)}` : 'No active sprint'}<span>{r.issues.length} tasks</span></small>
                    <span className="ov-progress" title={`${done} of ${scope.length} ${r.sprint ? 'sprint ' : ''}tasks done`}><i><i style={{ width: `${percent}%` }} /></i>{r.sprint ? 'Sprint ' : ''}{percent}%</span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="ov-card ov-table">
            <h2>{segment ? STATUS[segment] : metric ? metricName : 'Tasks overview'}<small>{Math.min(listed.length, 8)} of {listed.length}</small></h2>
            <table>
              <thead><tr><th>Name</th><th>Updated</th><th>Priority</th><th>Assignee</th><th>Status</th><th>Next</th></tr></thead>
              <tbody>
                {listed.slice(0, 8).map((i) => (
                  <tr key={i.id}>
                    <td><Link to={`/projects/${i.projectId}/issues/${i.id}`}><span className="ov-key">{i.key}</span>{i.title}</Link></td>
                    <td>{day(i.updatedAt)}</td>
                    <td><span className={`ov-pill ${i.priority}`}>{i.priority}</span></td>
                    <td>{i.assigneeId === me ? 'You' : i.assigneeId ? 'Teammate' : 'Unassigned'}</td>
                    <td><span key={i.status} className={`ov-status ${i.status}`}>{STATUS[i.status]}</span></td>
                    <td className="ov-act">
                      {i.status === 'done' ? (
                        <CircleCheck size={20} className="ov-finished" aria-label="Completed" />
                      ) : (() => {
                        const [, label, Icon] = NEXT[i.status];
                        return (
                          <button type="button" className={`ov-step ${i.status}`} title={label} aria-label={`${label}: ${i.title}`}
                            disabled={moving.isLoading} onClick={() => advance(i)}>
                            <Icon size={13} />
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!listed.length && <p className="ov-none">{recent.length ? 'No tasks match this metric.' : 'No tasks yet. Create one to get started.'}</p>}
          </section>
        </div>

        <aside>
          <section className="ov-card">
            <h2>Task progress</h2>
            <div className="ov-gauge">
              <svg viewBox="0 0 200 110" aria-hidden="true">
                <path d="M16 100 A84 84 0 0 1 184 100" className="base" />
                {KEYS.map((k, n) => share(k) > 0 && (
                  <path key={k} d="M16 100 A84 84 0 0 1 184 100" pathLength="100"
                    className={segment && segment !== k ? `${k} dim` : k}
                    strokeDasharray={`${Math.max(share(k) - 1, 0.5)} 200`}
                    strokeDashoffset={-KEYS.slice(0, n).reduce((t, x) => t + share(x), 0)}
                    onClick={() => toggle(k)}>
                    <title>{`${STATUS[k]}: ${count(k)} of ${issues.length}`}</title>
                  </path>
                ))}
              </svg>
              <p key={segment}>
                <b><CountUp value={segment ? count(segment) : percentDone} />{segment ? '' : '%'}</b>
                {segment ? STATUS[segment] : 'complete'}
              </p>
            </div>
            <p className="ov-message" key={mark}>{message}</p>
            <ul className="ov-legend">
              {KEYS.map((k) => (
                <li key={k} className={k}>
                  <button type="button" aria-pressed={segment === k} onClick={() => toggle(k)}>
                    <i />{STATUS[k]}<b>{count(k)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="ov-card">
            <h2>Latest activity</h2>
            <ol className="ov-feed">
              {recent.slice(0, 6).map((i) => (
                <li key={i.id} className={i.status}>
                  <Link to={`/projects/${i.projectId}/issues/${i.id}`}>
                    <strong>{i.title}</strong> {i.createdAt === i.updatedAt ? 'was created' : `updated · ${STATUS[i.status]}`}
                    <small>{rows.find((r) => r.id === i.projectId)?.name} · {day(i.updatedAt)}</small>
                  </Link>
                </li>
              ))}
            </ol>
            {!recent.length && <p className="ov-none">Nothing yet.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
