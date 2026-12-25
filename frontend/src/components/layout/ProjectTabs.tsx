import { NavLink } from 'react-router-dom';
import { Columns3, Layers, ListChecks, Users } from 'lucide-react';
import { useGetMyProjectsQuery } from '../../app/api';
import './projectTabs.css';

const TABS = [
  ['board', 'Board', Columns3],
  ['backlog', 'Backlog', Layers],
  ['issues', 'Issues', ListChecks],
  ['members', 'Members', Users],
] as const;

export function ProjectTabs({ projectId }: { projectId: string }) {
  const { data: projects } = useGetMyProjectsQuery();
  const project = projects?.find((p) => p.id === projectId);
  return (
    <nav className="ptabs" aria-label="Project">
      {project && <strong><i>{project.key.slice(0, 2)}</i>{project.name}</strong>}
      <div>
        {TABS.map(([path, label, Icon]) => (
          <NavLink key={path} to={`/projects/${projectId}/${path}`}><Icon size={15} />{label}</NavLink>
        ))}
      </div>
    </nav>
  );
}
