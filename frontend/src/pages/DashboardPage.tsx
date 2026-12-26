import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, CalendarDays, PartyPopper, Plus } from 'lucide-react';
import { api, useGetMyProjectsQuery, useListSprintsQuery, type Issue } from '../app/api';
import type { RootState } from '../app/store';
import './dashboard.css';

const STATUS = [
  ['to_do', 'To do'],
  ['in_progress', 'In progress'],
  ['in_review', 'In review'],
  ['done', 'Done'],
] as const;
const RANK = { critical: 0, high: 1, medium: 2, low: 3 };
type Project = { id: string; key: string; name: string };

// Loads one project's board and sprints, and draws its row.
function ProjectRow({ project }: { project: Project }) {
  const { data: columns } = api.useGetBoardQuery(project.id);
  const { data: sprints } = useListSprintsQuery(project.id);
  const issues = columns?.flatMap((c) => c.issues) ?? [];
  const sprint = sprints?.find((s) => s.status === 'active');
  const scope = sprint ? issues.filter((i) => i.sprintId === sprint.id) : issues;
  const done = scope.filter((i) => i.status === 'done').length;
  const percent = scope.length ? Math.round((done / scope.length) * 100) : 0;
  const days = sprint ? Math.round((Date.parse(sprint.endDate.slice(0, 10)) - Date.parse(new Date().toLocaleDateString('en-CA'))) / 86400000) : 0;

  return (
    <li>
      <Link to={`/projects/${project.id}/board`} className="db-project">
        <span className="db-ring" style={{ '--p': percent } as React.CSSProperties}><b>{percent}%</b></span>
        <span className="db-grow">
          <strong>{project.name}</strong>
          <small>
            {sprint ? `${sprint.name} · ${done} of ${scope.length} done` : scope.length ? `${done} of ${scope.length} done` : 'No issues yet'}
          </small>
        </span>
        {sprint && (
          <span className={days < 0 ? 'db-days late' : 'db-days'}>
            <CalendarDays size={13} />
            {days < 0 ? `${-days}d over` : days === 0 ? 'Ends today' : `${days}d left`}
          </span>
        )}
        <ArrowRight size={16} className="db-arrow" />
      </Link>
    </li>
  );
}

export default function DashboardPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const state = useSelector((s: RootState) => s);
  const { data: projects, isLoading, isError, refetch } = useGetMyProjectsQuery();
  const [onlyMine, setOnlyMine] = useState(true);

  // ProjectRow loads the boards; this reads the same cache.
  const issues: Issue[] = (projects ?? []).flatMap(
    (p) => api.endpoints.getBoard.select(p.id)(state).data?.flatMap((c) => c.issues) ?? [],
  );
  const open = issues.filter((i) => i.status !== 'done');
  const mine = open.filter((i) => i.assigneeId === user?.id);
  const tasks = [...(onlyMine ? mine : open)].sort((a, b) => RANK[a.priority] - RANK[b.priority]).slice(0, 5);
  const hour = new Date().getHours();

  return (
    <div className="db">
      <header className="db-head">
        <div>
          <p>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <span>{mine.length ? `${mine.length} open ${mine.length === 1 ? 'task is' : 'tasks are'} waiting for you.` : 'Nothing is assigned to you right now.'}</span>
        </div>
        <Link to="/projects" className="db-cta"><Plus size={16} /> New project</Link>
      </header>

      {isError && <p className="db-empty" role="alert">Couldn’t load your projects. <button type="button" onClick={() => refetch()}>Try again</button></p>}

      <ul className="db-stats">
        {STATUS.map(([status, label]) => {
          const count = issues.filter((i) => i.status === status).length;
          return (
            <li key={status} className={status}>
              <span>{label}</span>
              <strong>{count}</strong>
              <i><i style={{ width: `${issues.length ? (count / issues.length) * 100 : 0}%` }} /></i>
            </li>
          );
        })}
      </ul>

      <div className="db-grid">
        <section className="db-panel">
          <div className="db-title">
            <h2>Up next</h2>
            <div className="db-switch" role="group" aria-label="Which tasks">
              <button type="button" aria-pressed={onlyMine} onClick={() => setOnlyMine(true)}>Mine</button>
              <button type="button" aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)}>Everyone</button>
            </div>
          </div>
          {tasks.length ? (
            <ul className="db-list">
              {tasks.map((i) => (
                <li key={i.id}>
                  <Link to={`/projects/${i.projectId}/issues/${i.id}`} className="db-task">
                    <span className={`db-dot ${i.status}`} title={STATUS.find(([s]) => s === i.status)?.[1]} />
                    <span className="db-grow"><strong>{i.title}</strong><small>{i.key} · {STATUS.find(([s]) => s === i.status)?.[1]}</small></span>
                    <span className={`db-prio ${i.priority}`}>{i.priority}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="db-empty">
              <PartyPopper size={28} />
              <p>{onlyMine && open.length ? 'You’re all clear. See what the team is working on under Everyone.' : 'No open tasks. Add an issue from a project board.'}</p>
            </div>
          )}
        </section>

        <section className="db-panel">
          <div className="db-title">
            <h2>Sprints and projects</h2>
            <Link to="/projects">View all</Link>
          </div>
          {isLoading ? (
            <p className="db-empty">Loading…</p>
          ) : projects?.length ? (
            <ul className="db-list">{projects.map((p) => <ProjectRow key={p.id} project={p} />)}</ul>
          ) : (
            <div className="db-empty"><p>Create your first project to start planning.</p><Link to="/projects">Create a project</Link></div>
          )}
        </section>
      </div>
    </div>
  );
}
