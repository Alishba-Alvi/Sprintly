import { NavLink, useLocation } from 'react-router-dom';
import { Columns3, Layers, ListChecks, Users } from 'lucide-react';
import './projectTabs.css';

const TABS = [
  ['board', 'Board', Columns3],
  ['backlog', 'Backlog', Layers],
  ['issues', 'Issues', ListChecks],
  ['members', 'Members', Users],
] as const;

export function ProjectTabs({ projectId }: { projectId: string }) {
  const onBoard = useLocation().pathname.endsWith('/board');
  return (
    <nav className="ptabs" aria-label="Project">
      {onBoard && <h1>Board</h1>}
      <div>
        {TABS.map(([path, label, Icon]) => (
          <NavLink key={path} to={`/projects/${projectId}/${path}`}><Icon size={15} />{label}</NavLink>
        ))}
      </div>
    </nav>
  );
}
