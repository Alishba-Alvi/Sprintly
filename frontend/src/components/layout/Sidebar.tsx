import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FolderKanban, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { RootState } from '../../app/store';
import { useGetMyProjectsQuery, useLogoutUserMutation } from '../../app/api';
import { Logo } from '../Logo';
import { Avatar } from '../ui/Avatar';

export function Sidebar() {
  const user = useSelector((state: RootState) => state.auth.user);
  const { data: projects } = useGetMyProjectsQuery();
  const [logout] = useLogoutUserMutation();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={collapsed ? 'side collapsed' : 'side'}>
      <div className="side-brand">
        <Logo size={28} />
        <span className="side-label">Sprintly</span>
        <button type="button" className="side-toggle" aria-label="Toggle sidebar" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      <nav aria-label="Main">
        <NavLink to="/dashboard" className="side-link" title="Dashboard">
          <LayoutDashboard size={18} />
          <span className="side-label">Dashboard</span>
        </NavLink>
        <NavLink to="/projects" end className="side-link" title="Projects">
          <FolderKanban size={18} />
          <span className="side-label">Projects</span>
        </NavLink>

        <div className="side-heading side-label">Your projects</div>
        {projects?.map((p) => (
          <NavLink key={p.id} to={`/projects/${p.id}/board`} className="side-link" title={p.name}>
            <span className="side-mark">{p.key.slice(0, 2)}</span>
            <span className="side-label">{p.name}</span>
          </NavLink>
        ))}
      </nav>

      {user && (
        <div className="side-user">
          <Avatar name={user.name || user.email} size={32} />
          <span className="side-label">{user.name || user.email}</span>
          <button type="button" aria-label="Log out" title="Log out" onClick={() => logout()}>
            <LogOut size={17} />
          </button>
        </div>
      )}
    </aside>
  );
}
