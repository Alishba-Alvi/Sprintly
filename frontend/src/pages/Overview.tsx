import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { CalendarDays, CircleCheck, ClipboardList, Folder, Hourglass, Plus, UserRoundX } from 'lucide-react';
import { api, useGetMyProjectsQuery, useListSprintsQuery, type Issue } from '../app/api';
import type { RootState } from '../app/store';
import './overview.css';

const STATUS = { to_do: 'Not started', in_progress: 'In progress', in_review: 'In review', done: 'Completed' } as const;
const KEYS = Object.keys(STATUS) as Issue['status'][];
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
  const listed = recent.filter((i) => metricList.some((m) => m.id === i.id));

  return (
    <div className="ov">
      {projects?.map((p) => <Load key={p.id} id={p.id} />)}
      <header className="ov-head">
        <h1>Dashboard</h1>
        <select aria-label="Filter by project" value={only} onChange={(e) => setOnly(e.target.value)}>
          <option value="">All projects</option>
          {projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {target && <Link className="ov-btn main" to={`/projects/${target}/issues/new`}><Plus size={15} /> Create task</Link>}
        <Link className="ov-btn" to="/projects"><Plus size={15} /> Add project</Link>
      </header>
      {isError && <p role="alert">Couldn’t load your projects. <button type="button" onClick={() => refetch()}>Try again</button></p>}

      <div className="ov-grid">
        <div className="ov-main">
          <ul className="ov-stats">
            {stats.map(([label, list, Icon]) => (
              <li key={label}>
                <button type="button" className="ov-card" aria-pressed={metric === stats.findIndex((x) => x[0] === label)}
                  title={label === 'Unassigned' ? 'Open tasks with no assignee. Click to list them.' : `Click to list ${label.toLowerCase()}`}
                  onClick={() => setMetric(stats.findIndex((x) => x[0] === label))}>
                  <span>{label}<Icon size={16} aria-hidden="true" /></span>
                  <strong>{list.length}</strong>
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
                  <Link key={r.id} to={`/projects/${r.id}/board`} className="ov-folder">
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
            <h2>{metric ? metricName : 'Tasks overview'}<small>{Math.min(listed.length, 8)} of {listed.length}</small></h2>
            <table>
              <thead><tr><th>Name</th><th>Updated</th><th>Priority</th><th>Assignee</th><th>Status</th></tr></thead>
              <tbody>
                {listed.slice(0, 8).map((i) => (
                  <tr key={i.id}>
                    <td><Link to={`/projects/${i.projectId}/issues/${i.id}`}><span className="ov-key">{i.key}</span>{i.title}</Link></td>
                    <td>{day(i.updatedAt)}</td>
                    <td><span className={`ov-pill ${i.priority}`}>{i.priority}</span></td>
                    <td>{i.assigneeId === me ? 'You' : i.assigneeId ? 'Teammate' : 'Unassigned'}</td>
                    <td><span className={`ov-status ${i.status}`}>{STATUS[i.status]}</span></td>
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
              <svg viewBox="0 0 200 108" role="img" aria-label={KEYS.map((s) => `${count(s)} ${STATUS[s]}`).join(', ')}>
                <path d="M16 100 A84 84 0 0 1 184 100" className="base" />
                {KEYS.map((s, n) => share(s) > 0 && (
                  <path key={s} d="M16 100 A84 84 0 0 1 184 100" pathLength="100" className={s}
                    strokeDasharray={`${Math.max(share(s) - 1, 0.5)} 200`}
                    strokeDashoffset={-KEYS.slice(0, n).reduce((a, k) => a + share(k), 0)}>
                    <title>{`${STATUS[s]}: ${count(s)} of ${issues.length}`}</title>
                  </path>
                ))}
              </svg>
              <p>Total tasks<b>{issues.length}</b></p>
            </div>
            <ul className="ov-legend">
              {KEYS.map((s) => <li key={s} className={s}><i />{STATUS[s]}<b>{Math.round(share(s))}%</b></li>)}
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
