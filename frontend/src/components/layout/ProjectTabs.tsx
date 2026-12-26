import { NavLink } from 'react-router-dom';
import { Columns3, Layers, ListChecks, Users } from 'lucide-react';
import './projectTabs.css';
import { useGetMyProjectsQuery, useGetProjectMembersQuery, useListSprintsQuery } from '../../app/api';

const TABS = [
  ['board', 'Board', Columns3],
  ['backlog', 'Backlog', Layers],
  ['issues', 'Issues', ListChecks],
  ['members', 'Members', Users],
] as const;

// Project name, the running sprint and the people on it.
function ProjectHead({ projectId }: { projectId: string }) {
  const project = useGetMyProjectsQuery().data?.find((p) => p.id === projectId);
  const sprint = useListSprintsQuery(projectId).data?.find((s) => s.status === 'active');
  const members = useGetProjectMembersQuery(projectId).data ?? [];
  const date = (value: string) => new Date(`${value.slice(0, 10)}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <header className="ph">
      <div>
        <h1>{project?.name}</h1>
        <p>
          Key <b>{project?.key}</b>
          {sprint && <> <span>{sprint.name}: <b>{date(sprint.startDate)} to {date(sprint.endDate)}</b></span> <em>In progress</em></>}
        </p>
      </div>
      <ul aria-label="Members">
        {members.slice(0, 5).map((m) => <li key={m.id} title={m.user.name}>{m.user.name.slice(0, 2).toUpperCase()}</li>)}
        {members.length > 5 && <li>+{members.length - 5}</li>}
      </ul>
    </header>
  );
}

export function ProjectTabs({ projectId }: { projectId: string }) {
  return (
    <nav className="ptabs" aria-label="Project">
      <ProjectHead projectId={projectId} />
      <div>
        {TABS.map(([path, label, Icon]) => (
          <NavLink key={path} to={`/projects/${projectId}/${path}`}><Icon size={15} />{label}</NavLink>
        ))}
      </div>
    </nav>
  );
}
