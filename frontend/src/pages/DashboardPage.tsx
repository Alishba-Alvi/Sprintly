import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowUpRight, Plus } from 'lucide-react';
import { api, useGetMyProjectsQuery, useListSprintsQuery } from '../app/api';
import type { RootState } from '../app/store';
import './dashboard.css';

const STATUS = [
  ['done', 'Done'],
  ['in_review', 'In review'],
  ['in_progress', 'In progress'],
  ['to_do', 'To do'],
] as const;
const RANK = { critical: 0, high: 1, medium: 2, low: 3 };
const DAY = 86400000;
const date = (v: string) => Date.parse(v.slice(0, 10));
const short = (v: string) => new Date(date(v)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// Keeps one project's board and sprints loaded.
function Load({ id }: { id: string }) {
  api.useGetBoardQuery(id);
  useListSprintsQuery(id);
  return null;
}

// Four concentric arcs, one per status.
function Orbit({ counts, percent }: { counts: number[]; percent: number }) {
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <div className="db-orbit" role="img" aria-label={STATUS.map(([, l], n) => `${counts[n]} ${l}`).join(', ')}>
      <svg viewBox="0 0 200 200">
        {STATUS.map(([s], n) => (
          <g key={s} className={s} transform="rotate(-90 100 100)">
            <circle cx="100" cy="100" r={92 - n * 13} className="track" />
            {counts[n] > 0 && (
              <circle cx="100" cy="100" r={92 - n * 13} pathLength="100" className="arc" strokeDasharray={`${(counts[n] / total) * 100} 100`} />
            )}
          </g>
        ))}
      </svg>
      <b>{percent}<small>%</small></b>
    </div>
  );
}

export default function DashboardPage() {
  const state = useSelector((s: RootState) => s);
  const user = state.auth.user;
  const { data: projects, isLoading, isError, refetch } = useGetMyProjectsQuery();
  const [picked, setPicked] = useState('');
  const [onlyMine, setOnlyMine] = useState(true);

  const rows = (projects ?? []).map((p) => {
    const issues = api.endpoints.getBoard.select(p.id)(state).data?.flatMap((c) => c.issues) ?? [];
    const sprint = api.endpoints.listSprints.select(p.id)(state).data?.find((s) => s.status === 'active');
    return { ...p, issues, sprint };
  });
  const sprinting = rows.filter((r) => r.sprint);
  const focus = sprinting.find((r) => r.id === picked) ?? sprinting[0];
  const all = rows.flatMap((r) => r.issues);
  const scope = focus ? focus.issues.filter((i) => i.sprintId === focus.sprint!.id) : all;
  const counts = STATUS.map(([s]) => scope.filter((i) => i.status === s).length);
  const percent = scope.length ? Math.round((counts[0] / scope.length) * 100) : 0;

  const today = date(new Date().toLocaleDateString('en-CA'));
  const length = focus ? Math.max((date(focus.sprint!.endDate) - date(focus.sprint!.startDate)) / DAY + 1, 1) : 1;
  const day = focus ? Math.min(Math.max((today - date(focus.sprint!.startDate)) / DAY + 1, 0), length) : 0;
  const late = !!focus && today > date(focus.sprint!.endDate);
  const elapsed = Math.round((day / length) * 100);
  const pace = !scope.length ? 'Add issues to this sprint to track it.' : late ? 'Past its end date. Time to wrap up.' : percent >= elapsed ? 'On pace.' : 'Work is trailing the calendar.';

  const open = all.filter((i) => i.status !== 'done');
  const tasks = open
    .filter((i) => !onlyMine || i.assigneeId === user?.id)
    .sort((a, b) => RANK[a.priority] - RANK[b.priority])
    .slice(0, 5);

  return (
    <div className="db">
      {projects?.map((p) => <Load key={p.id} id={p.id} />)}

      <header className="db-top">
        <div>
          <p>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{user?.name ? `${user.name.split(' ')[0]}’s desk` : 'Your desk'}</h1>
        </div>
        <Link to="/projects" className="db-cta"><Plus size={15} /> New project</Link>
      </header>

      {isError && <p role="alert">Couldn’t load your projects. <button type="button" onClick={() => refetch()}>Try again</button></p>}

      <div className="db-layout">
        <section className="db-focus" aria-label="Sprint progress">
          {sprinting.length > 1 && (
            <div className="db-tabs" role="group" aria-label="Choose sprint">
              {sprinting.map((r) => (
                <button key={r.id} type="button" aria-pressed={r.id === focus?.id} onClick={() => setPicked(r.id)}>{r.name}</button>
              ))}
            </div>
          )}
          <div className="db-hero">
            <div>
              <p className="db-over">{focus ? `${focus.name} · ${short(focus.sprint!.startDate)} to ${short(focus.sprint!.endDate)}` : 'All projects'}</p>
              <h2>{focus ? focus.sprint!.name : 'No sprint running'}</h2>
              <p>{focus ? pace : 'Start one from a project backlog to see its pace here.'}</p>
              <ul className="db-key">
                {STATUS.map(([s, l], n) => <li key={s} className={s}><i />{l}<b>{counts[n]}</b></li>)}
              </ul>
            </div>
            <Orbit counts={counts} percent={percent} />
          </div>
          {focus && (
            <div className="db-time">
              <span>Day {day} of {length}</span>
              <div><i style={{ width: `${elapsed}%` }} /><em style={{ left: `${percent}%` }} title={`${percent}% done`} /></div>
              <Link to={`/projects/${focus.id}/board`}>Open board <ArrowUpRight size={14} /></Link>
            </div>
          )}
        </section>

        <section className="db-queue">
          <div className="db-title">
            <h2>Up next</h2>
            <button type="button" aria-pressed={!onlyMine} onClick={() => setOnlyMine(!onlyMine)}>{onlyMine ? 'Mine' : 'Everyone'}</button>
          </div>
          <ol>
            {tasks.map((i) => (
              <li key={i.id}>
                <Link to={`/projects/${i.projectId}/issues/${i.id}`}>
                  <span><strong>{i.title}</strong><small className={i.priority}>{i.key} · {i.priority}</small></span>
                  <ArrowUpRight size={15} />
                </Link>
              </li>
            ))}
          </ol>
          {!tasks.length && <p className="db-none">{onlyMine && open.length ? 'Your desk is clear. Switch to Everyone to see team work.' : 'No open tasks.'}</p>}
        </section>

        <section className="db-projects">
          <div className="db-title"><h2>Projects</h2><Link to="/projects">All projects</Link></div>
          {isLoading && <p className="db-none">Loading…</p>}
          {projects && !projects.length && <p className="db-none">No projects yet. <Link to="/projects">Create your first</Link>.</p>}
          <ul>
            {rows.map((r) => (
              <li key={r.id}>
                <Link to={`/projects/${r.id}/board`}>
                  <span className="db-mono">{r.key.slice(0, 2)}</span>
                  <strong>{r.name}<small>{r.issues.length ? `${r.issues.filter((i) => i.status !== 'done').length} open of ${r.issues.length}` : 'Ready for a first issue'}</small></strong>
                  <span className="db-bar" aria-hidden="true">
                    {STATUS.map(([s]) => <i key={s} className={s} style={{ flexGrow: r.issues.filter((i) => i.status === s).length }} />)}
                  </span>
                  <ArrowUpRight size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
