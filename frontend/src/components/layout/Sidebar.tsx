import './nova.css';
import { useEffect, useState } from 'react';
import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom';
import { useSelector, shallowEqual } from 'react-redux';
import { ChevronDown, ListTodo, FolderKanban, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import type { RootState } from '../../app/store';
import { api, useGetMyProjectsQuery, useGetBoardQuery, useListSprintsQuery, useLogoutUserMutation } from '../../app/api';
import { Logo } from '../Logo';
import { Avatar } from '../ui/Avatar';
import './sidebarBrand.css';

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
  const [collapsed, setCollapsed] = useState(true);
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
  const issueLink = (i: (typeof issues)[number]) => (
    <Link key={i.id} className="sb-sub" to={`/projects/${i.projectId}/issues/${i.id}`} title={`${i.key} ${i.title}`}>{i.title}</Link>
  );
  // A menu needs the wide sidebar; on small screens, go to the project list instead.
  const navigate = useNavigate();
  const toggle = (name: 'new' | 'tasks') => {
    if (window.matchMedia('(max-width: 720px)').matches) return navigate(openId && name === 'new' ? `/projects/${openId}/issues/new` : '/projects');
    setCollapsed(false);
    setMenu(menu === name && !collapsed ? null : name);
  };

  return (
    <aside className={collapsed ? 'sb sb-min' : 'sb'}>
      {projects.map((p) => <Loader key={p.id} id={p.id} />)}
      <div className="sb-brand">
        <Logo size={30} />
        <span className="sb-text">Sprintly</span>
        <button type="button" aria-label="Toggle sidebar" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      <nav aria-label="Main">
        <button type="button" className="sb-row" title="New issue" aria-expanded={menu === 'new'} onClick={() => toggle('new')}>
          <span className="sb-icon sb-plus"><Plus size={15} strokeWidth={3} /></span>
          <span className="sb-text">New issue</span>
        </button>
        {menu === 'new' && (
          <div className="sb-panel sb-text">
            <p>{projects.length ? 'Choose a project' : 'Create a project first'}</p>
            {projects.map((p) => (
              <Link key={p.id} className="sb-option" to={`/projects/${p.id}/issues/new`} onClick={() => setMenu(null)}>
                <i>{p.key.slice(0, 2)}</i><span>{p.name}</span>
              </Link>
            ))}
            {!projects.length && <Link className="sb-option" to="/projects"><span>Go to Projects</span></Link>}
          </div>
        )}
        <NavLink to="/dashboard" className="sb-row" title="Dashboard">
          <span className="sb-icon"><LayoutDashboard size={18} /></span><span className="sb-text">Dashboard</span>
        </NavLink>
        <NavLink to="/projects" end className="sb-row" title="Projects">
          <span className="sb-icon"><FolderKanban size={18} /></span><span className="sb-text">Projects</span>
        </NavLink>
        <button type="button" className="sb-row" title="My tasks" aria-expanded={menu === 'tasks'} onClick={() => toggle('tasks')}>
          <span className="sb-icon"><ListTodo size={18} /></span><span className="sb-text">My tasks</span>
          {mine.length > 0 && <span className="sb-count sb-text">{mine.length}</span>}
          <ChevronDown size={15} className="sb-chevron sb-text" />
        </button>
        {menu === 'tasks' && (
          <div className="sb-panel sb-text">
            {mine.length === 0 && <p>Nothing assigned yet. Browse open issues:</p>}
            {mine.slice(0, 5).map((i) => (
              <Link key={i.id} className="sb-option" to={`/projects/${i.projectId}/issues/${i.id}`} title={`${i.key} ${i.title}`}>
                <i>{i.key.slice(0, 2)}</i><span>{i.title}</span>
              </Link>
            ))}
            {mine.length === 0 && projects.map((p) => (
              <Link key={p.id} className="sb-option" to={`/projects/${p.id}/issues`} onClick={() => setMenu(null)}>
                <i>{p.key.slice(0, 2)}</i><span>{p.name}</span>
              </Link>
            ))}
          </div>
        )}

        {projects.length > 0 && <p className="sb-label sb-text">Projects</p>}
        {projects.map((p, n) => {
          const list = boards[n]?.flatMap((c) => c.issues) ?? [];
          const sprint = sprints[n]?.find((s) => s.status === 'active');
          const scope = sprint ? list.filter((i) => i.sprintId === sprint.id) : list;
          const pct = scope.length ? Math.round((scope.filter((i) => i.status === 'done').length / scope.length) * 100) : 0;
          return (
            <Link key={p.id} to={`/projects/${p.id}/board`} className={p.id === openId ? 'sb-row active' : 'sb-row'} title={`${p.name}: ${pct}% done`}>
              <span className="sb-ring" style={{ '--p': `${pct}%` } as React.CSSProperties}><i>{p.key.slice(0, 2)}</i></span>
              <span className="sb-text sb-two">{p.name}<small>{sprint ? sprint.name : `${scope.length} issues`} · {pct}%</small></span>
            </Link>
          );
        })}

        {seen.length > 0 && <div className="sb-recent sb-text"><p className="sb-label">Jump back in</p>{seen.map(issueLink)}</div>}
      </nav>

      {user && (
        <div className="sb-user">
          <Avatar name={user.name || user.email} size={30} />
          <span className="sb-text">{user.name || user.email}</span>
          <button type="button" aria-label="Log out" title="Log out" onClick={() => logout()}><LogOut size={16} /></button>
        </div>
      )}
    </aside>
  );
}
