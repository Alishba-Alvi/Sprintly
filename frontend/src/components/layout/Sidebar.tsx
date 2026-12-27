import './nova.css';
import { useEffect, useState } from 'react';
import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom';
import { useSelector, shallowEqual } from 'react-redux';
import { CaretDown, CheckCircle, CheckSquare, Circle, CircleDashed, CircleHalf, House, MagnifyingGlass, Plus, SidebarSimple, SignOut } from '@phosphor-icons/react';
import type { RootState } from '../../app/store';
import { api, useGetMyProjectsQuery, useGetBoardQuery, useListSprintsQuery, useLogoutUserMutation } from '../../app/api';
import { Logo } from '../Logo';
import { Avatar } from '../ui/Avatar';
import './nav.css';

const TONES = ['#7c2438', '#9c4a28', '#55632f', '#5e3a70'];

/** The project's initial on a soft tile of its own colour. */
function Mark({ name, index }: { name: string; index: number }) {
  let picked: string | null = null;
  // The colour chosen at creation is kept in this browser only.
  try { picked = localStorage.getItem(`sprintly-colour-${name}`); } catch { /* storage is optional */ }
  return <i className="nv-mark" aria-hidden="true" style={{ '--mark': picked ?? TONES[index % TONES.length] } as React.CSSProperties}>{name.charAt(0).toUpperCase()}</i>;
}

const STATUS_ICONS = { to_do: CircleDashed, in_progress: CircleHalf, in_review: Circle, done: CheckCircle };


function Loader({ id }: { id: string }) {
  useGetBoardQuery(id);
  useListSprintsQuery(id);
  return null;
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
  const matched = useMatch('/projects/:projectId/*')?.params.projectId;
  const openId = matched === 'new' ? undefined : matched;

  useEffect(() => setMenu(null), [openId]);

  const issues = boards.flatMap((b) => b?.flatMap((c) => c.issues) ?? []);
  const mine = issues.filter((i) => i.assigneeId === user?.id && i.status !== 'done');
  // A menu needs the wide sidebar; on small screens, go to the project list instead.
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = q ? issues.filter((i) => `${i.key} ${i.title}`.toLowerCase().includes(q)).slice(0, 6) : [];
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
          <SidebarSimple size={18} weight="regular" />
        </button>
      </div>

      <label className="nv-search nv-text">
        <MagnifyingGlass size={16} />
        <input aria-label="Search issues" placeholder="Search issues" value={query}
          onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} />
      </label>
      {q && (
        <div className="nv-pick nv-text">
          {found.map((i) => <Link key={i.id} to={`/projects/${i.projectId}/issues/${i.id}`} onClick={() => setQuery('')}>{i.key} · {i.title}</Link>)}
          {!found.length && <p>No matching issues.</p>}
        </div>
      )}

      <button type="button" className="nv-create" title="New issue" onClick={create}>
        <Plus size={16} weight="bold" /><span className="nv-text">New issue</span>
      </button>
      {menu === 'new' && !openId && (
        <div className="nv-pick nv-text">
          <p>{projects.length ? 'Which project?' : 'Create a project first.'}</p>
          {projects.map((p) => <Link key={p.id} to={`/projects/${p.id}/issues/new`} onClick={() => setMenu(null)}>{p.name}</Link>)}
          {!projects.length && <Link to={{ search: '?new=project' }}>Create a project</Link>}
        </div>
      )}

      <nav aria-label="Main">
        <NavLink to="/dashboard" className="nv-row" title="Home">
          <House size={18} weight="regular" /><span className="nv-text">Home</span>
        </NavLink>
        <button type="button" className="nv-row" title="My tasks" aria-expanded={menu === 'tasks'} onClick={() => toggle('tasks')}>
          <CheckSquare size={18} weight="regular" /><span className="nv-text">My tasks</span>
          {mine.length > 0 && <b className="nv-text">{mine.length}</b>}
          <CaretDown size={14} className="nv-text nv-chev" />
        </button>
        {menu === 'tasks' && (
          <div className="nv-tasks nv-text">
            {mine.slice(0, 5).map((i) => {
              const Icon = STATUS_ICONS[i.status];
              return (
                <Link key={i.id} to={`/projects/${i.projectId}/issues/${i.id}`} title={i.title}>
                  <Icon size={18} weight="regular" className={`nv-state ${i.status}`} />
                  <span>{i.title}<small>{i.key} · {i.status.replace(/_/g, ' ')}</small></span>
                </Link>
              );
            })}
            {!mine.length && <p>You’re all caught up.</p>}
          </div>
        )}

        <div className="nv-head">
          <span className="nv-text">Projects</span>
          <Link to="/projects" className="nv-all nv-text">View all</Link>
          <Link to={{ search: '?new=project' }} className="nv-add" title="New project" aria-label="New project">
            <Plus size={14} weight="bold" />
          </Link>
        </div>
        <div className="nv-projects">
        {projects.map((p, n) => {
          const list = boards[n]?.flatMap((c) => c.issues) ?? [];
          const sprint = sprints[n]?.find((s) => s.status === 'active');
          const scope = sprint ? list.filter((i) => i.sprintId === sprint.id) : list;
          const pct = scope.length ? Math.round((scope.filter((i) => i.status === 'done').length / scope.length) * 100) : 0;
          return (
            <Link key={p.id} to={`/projects/${p.id}/board`} className={p.id === openId ? 'nv-row active' : 'nv-row'}
              aria-current={p.id === openId ? 'page' : undefined} title={`${p.name}: ${sprint ? sprint.name + ', ' : ''}${pct}% done`}>
              <Mark name={p.name} index={n} /><span className="nv-text">{p.name}</span>{pct > 0 && <small className="nv-text">{pct}%</small>}
            </Link>
          );
        })}
        </div>
      </nav>

      {user && (
        <div className="nv-user">
          <Avatar name={user.name || user.email} size={30} />
          <span className="nv-text">{user.name || user.email}</span>
          <button type="button" aria-label="Log out" title="Log out" onClick={() => logout()}><SignOut size={18} weight="regular" /></button>
        </div>
      )}
    </aside>
  );
}
