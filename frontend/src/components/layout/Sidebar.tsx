import './nova.css';
import { useEffect, useState } from 'react';
import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom';
import { useSelector, shallowEqual } from 'react-redux';
import { ChevronDown, CircleCheckBig, House, History, LogOut, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import type { RootState } from '../../app/store';
import { api, useGetMyProjectsQuery, useGetBoardQuery, useListSprintsQuery, useLogoutUserMutation } from '../../app/api';
import { Logo } from '../Logo';
import { Avatar } from '../ui/Avatar';
import './nav.css';

function Loader({ id }: { id: string }) {
  useGetBoardQuery(id);
  useListSprintsQuery(id);
  return null;
}

function readRecent(key: string): string[] {
  try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
}

export function Sidebar() {
  const user = useSelector((s: RootState) => s.auth.user);
  const { data: projects = [] } = useGetMyProjectsQuery();
  const boards = useSelector((s: RootState) => projects.map((p) => api.endpoints.getBoard.select(p.id)(s).data), shallowEqual);
  const sprints = useSelector((s: RootState) => projects.map((p) => api.endpoints.listSprints.select(p.id)(s).data), shallowEqual);
  const [logout] = useLogoutUserMutation();
  // Open by default so labels are visible; the choice is remembered.
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('sprintly-nav') === 'min'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem('sprintly-nav', collapsed ? 'min' : 'open'); } catch { /* optional */ } }, [collapsed]);
  const [menu, setMenu] = useState<'new' | 'tasks' | null>(null);
  const openId = useMatch('/projects/:projectId/*')?.params.projectId;
  const issueId = useMatch('/projects/:projectId/issues/:issueId')?.params.issueId;
  const storeKey = `sprintly-recent-${user?.id}`;
  const [recent, setRecent] = useState(() => readRecent(storeKey));

  useEffect(() => {
    setMenu(null);
    if (!issueId || issueId === 'new') return;
    const next = [issueId, ...readRecent(storeKey).filter((id) => id !== issueId)].slice(0, 3);
    try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* storage is optional */ }
    setRecent(next);
  }, [issueId, openId, storeKey]);

  const issues = boards.flatMap((b) => b?.flatMap((c) => c.issues) ?? []);
  const mine = issues.filter((i) => i.assigneeId === user?.id && i.status !== 'done');
  const seen = recent.flatMap((id) => issues.find((i) => i.id === id) ?? []);
  // A menu needs the wide sidebar; on small screens, go to the project list instead.
  const navigate = useNavigate();
  const toggle = (name: 'new' | 'tasks') => {
    if (window.matchMedia('(max-width: 720px)').matches) return navigate(openId && name === 'new' ? `/projects/${openId}/issues/new` : '/projects');
    setCollapsed(false);
    setMenu(menu === name && !collapsed ? null : name);
  };

  // Inside a project, "New issue" goes straight to it. Elsewhere we ask which one.
  const create = () => (openId ? navigate(`/projects/${openId}/issues/new`) : toggle('new'));

  return (
    <aside className={collapsed ? 'nv nv-min' : 'nv'}>
      {projects.map((p) => <Loader key={p.id} id={p.id} />)}
      <div className="nv-brand">
        <Logo size={28} />
        <span className="nv-text">Sprintly</span>
        <button type="button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      <button type="button" className="nv-create" title="New issue" onClick={create}>
        <Plus size={16} strokeWidth={2.5} /><span className="nv-text">New issue</span>
      </button>
      {menu === 'new' && !openId && (
        <div className="nv-pick nv-text">
          <p>{projects.length ? 'Which project?' : 'Create a project first.'}</p>
          {projects.map((p) => <Link key={p.id} to={`/projects/${p.id}/issues/new`} onClick={() => setMenu(null)}>{p.name}</Link>)}
          {!projects.length && <Link to="/projects">Go to projects</Link>}
        </div>
      )}

      <nav aria-label="Main">
        <NavLink to="/dashboard" className="nv-row" title="Home">
          <House size={18} /><span className="nv-text">Home</span>
        </NavLink>
        <button type="button" className="nv-row" title="My tasks" aria-expanded={menu === 'tasks'} onClick={() => toggle('tasks')}>
          <CircleCheckBig size={18} /><span className="nv-text">My tasks</span>
          {mine.length > 0 && <b className="nv-text">{mine.length}</b>}
          <ChevronDown size={14} className="nv-text nv-chev" />
        </button>
        {menu === 'tasks' && (
          <div className="nv-sub nv-text">
            {mine.slice(0, 5).map((i) => <Link key={i.id} to={`/projects/${i.projectId}/issues/${i.id}`} title={i.title}><small>{i.key}</small>{i.title}</Link>)}
            {!mine.length && <p>Nothing assigned to you.</p>}
          </div>
        )}

        <div className="nv-head nv-text">
          <span>Projects</span>
          <Link to="/projects" title="View all and create projects">View all</Link>
        </div>
        {projects.map((p, n) => {
          const list = boards[n]?.flatMap((c) => c.issues) ?? [];
          const sprint = sprints[n]?.find((s) => s.status === 'active');
          const scope = sprint ? list.filter((i) => i.sprintId === sprint.id) : list;
          const pct = scope.length ? Math.round((scope.filter((i) => i.status === 'done').length / scope.length) * 100) : 0;
          return (
            <Link key={p.id} to={`/projects/${p.id}/board`} className={p.id === openId ? 'nv-row active' : 'nv-row'}
              aria-current={p.id === openId ? 'page' : undefined} title={`${p.name}: ${sprint ? sprint.name + ', ' : ''}${pct}% done`}>
              <i>{p.key.slice(0, 2)}</i><span className="nv-text">{p.name}</span><small className="nv-text">{pct}%</small>
            </Link>
          );
        })}

        {seen.length > 0 && (
          <div className="nv-text">
            <div className="nv-head"><span>Recent</span><History size={13} /></div>
            <div className="nv-sub">
              {seen.map((i) => <Link key={i.id} to={`/projects/${i.projectId}/issues/${i.id}`} title={i.title}><small>{i.key}</small>{i.title}</Link>)}
            </div>
          </div>
        )}
      </nav>

      {user && (
        <div className="nv-user">
          <Avatar name={user.name || user.email} size={30} />
          <span className="nv-text">{user.name || user.email}</span>
          <button type="button" aria-label="Log out" title="Log out" onClick={() => logout()}><LogOut size={16} /></button>
        </div>
      )}
    </aside>
  );
}
