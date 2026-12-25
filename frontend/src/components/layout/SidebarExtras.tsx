import { useEffect, useState } from 'react';
import { Link, useMatch } from 'react-router-dom';
import { useSelector, shallowEqual } from 'react-redux';
import { CircleCheck, History, Plus } from 'lucide-react';
import type { RootState } from '../../app/store';
import { api, useGetMyProjectsQuery, useGetBoardQuery, useListSprintsQuery } from '../../app/api';
import './sidebarExtras.css';

function Loader({ id }: { id: string }) {
  useGetBoardQuery(id);
  useListSprintsQuery(id);
  return null;
}

function readRecent(key: string): string[] {
  try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
}

function useSidebarData() {
  const { data: projects = [] } = useGetMyProjectsQuery();
  const boards = useSelector(
    (s: RootState) => projects.map((p) => api.endpoints.getBoard.select(p.id)(s).data), shallowEqual);
  const sprints = useSelector(
    (s: RootState) => projects.map((p) => api.endpoints.listSprints.select(p.id)(s).data), shallowEqual);
  const issues = boards.flatMap((b) => b?.flatMap((c) => c.issues) ?? []);
  return { projects, sprints, issues };
}

/** Top of the sidebar: create an issue, and see what is waiting for you. */
export function SidebarActions() {
  const userId = useSelector((s: RootState) => s.auth.user?.id);
  const openId = useMatch('/projects/:projectId/*')?.params.projectId;
  const { projects, issues } = useSidebarData();
  const [picking, setPicking] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const mine = issues.filter((i) => i.assigneeId === userId && i.status !== 'done');
  const target = openId ?? (projects.length === 1 ? projects[0].id : undefined);

  return (
    <div className="side-actions">
      {projects.map((p) => <Loader key={p.id} id={p.id} />)}
      {target ? (
        <Link className="side-new" to={`/projects/${target}/issues/new`} title="New issue">
          <Plus size={17} /><span className="side-label">New issue</span>
        </Link>
      ) : (
        <button type="button" className="side-new" title="New issue" aria-expanded={picking} disabled={!projects.length} onClick={() => setPicking(!picking)}>
          <Plus size={17} /><span className="side-label">New issue</span>
        </button>
      )}
      {!target && picking && projects.map((p) => (
        <Link key={p.id} className="side-mini" to={`/projects/${p.id}/issues/new`} onClick={() => setPicking(false)}>in {p.name}</Link>
      ))}

      <button type="button" className="side-row" title="My tasks" aria-expanded={showTasks} onClick={() => setShowTasks(!showTasks)}>
        <CircleCheck size={18} /><span className="side-label">My tasks</span>
        {mine.length > 0 && <b className="side-count">{mine.length}</b>}
      </button>
      {showTasks && (mine.length === 0
        ? <p className="side-mini side-label">Nothing assigned to you yet.</p>
        : mine.slice(0, 5).map((i) => (
          <Link key={i.id} className="side-mini side-label" to={`/projects/${i.projectId}/issues/${i.id}`}>{i.key} {i.title}</Link>
        )))}
    </div>
  );
}

/** Bottom of the sidebar: recent issues and the running sprint. */
export function SidebarPulse() {
  const userId = useSelector((s: RootState) => s.auth.user?.id);
  const match = useMatch('/projects/:projectId/issues/:issueId');
  const openId = useMatch('/projects/:projectId/*')?.params.projectId;
  const { projects, sprints, issues } = useSidebarData();
  const storeKey = `sprintly-recent-${userId}`;
  const [recent, setRecent] = useState(() => readRecent(storeKey));
  const viewed = match?.params.issueId === 'new' ? undefined : match?.params.issueId;

  useEffect(() => {
    if (!viewed) return;
    const next = [viewed, ...readRecent(storeKey).filter((id) => id !== viewed)].slice(0, 3);
    try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* storage is optional */ }
    setRecent(next);
  }, [viewed, storeKey]);

  const seen = recent.flatMap((id) => issues.find((i) => i.id === id) ?? []);
  // The open project's sprint first, otherwise any running sprint.
  const running = projects.flatMap((p, n) => {
    const sprint = sprints[n]?.find((s) => s.status === 'active');
    return sprint ? [{ project: p, sprint }] : [];
  });
  const current = running.find((r) => r.project.id === openId) ?? running[0];
  const inSprint = current ? issues.filter((i) => i.sprintId === current.sprint.id) : [];
  const done = inSprint.filter((i) => i.status === 'done').length;
  const days = current ? Math.ceil((new Date(`${current.sprint.endDate}T23:59:59`).getTime() - Date.now()) / 86_400_000) : 0;

  return (
    <div className="side-pulse side-label">
      {seen.length > 0 && (
        <div>
          <p className="side-title">Recently viewed</p>
          {seen.map((i) => <Link key={i.id} className="side-recent" title={`${i.key} ${i.title}`} to={`/projects/${i.projectId}/issues/${i.id}`}><History size={18} /><span>{i.title}</span></Link>)}
        </div>
      )}
      {current && (
        <Link className="side-sprint" to={`/projects/${current.project.id}/board`}>
          <strong>{current.sprint.name}</strong>
          <span>{days < 0 ? 'Overdue' : days <= 1 ? 'Ends today' : `${days} days left`} · {done}/{inSprint.length} done</span>
          {/* One square per issue, echoing the logo. */}
          <span className="side-squares" aria-hidden="true">
            {[...inSprint].sort((a, b) => Number(b.status === 'done') - Number(a.status === 'done')).slice(0, 24)
              .map((i) => <i key={i.id} data-s={i.status} />)}
          </span>
        </Link>
      )}
    </div>
  );
}
