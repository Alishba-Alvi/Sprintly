import { NavLink } from 'react-router-dom';
import { CalendarDays, Hash } from 'lucide-react';
import './projectTabs.css';
import { useGetMyProjectsQuery, useGetProjectMembersQuery, useListSprintsQuery, useGetBoardQuery } from '../../app/api';

// Two-tone icons: a soft body with a crisp detail that moves on hover.
const icon = (soft: React.ReactNode, line: React.ReactNode) => (
  <svg className="tab-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g fill="currentColor" fillOpacity="0.22">{soft}</g><g className="tab-move">{line}</g>
  </svg>
);

const TABS = [
  ['board', 'Board', icon(<rect x="3" y="4" width="18" height="16" rx="4" />, <path d="M8 8v8M12 8v4M16 8v6" />)],
  ['backlog', 'Backlog', icon(<path d="m12 3 9 5-9 5-9-5z" />, <path d="m3 12.5 9 5 9-5M3 17l9 5 9-5" />)],
  ['issues', 'Issues', icon(<rect x="4" y="3" width="16" height="18" rx="4" />, <path d="m8 12 3 3 5-6" />)],
  ['members', 'Members', icon(<><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-8 12-8 12 0z" /></>, <path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.800 3 5.500" />)],
] as const;

// Project name, the running sprint and the people on it.
function ProjectHead({ projectId }: { projectId: string }) {
  const project = useGetMyProjectsQuery().data?.find((p) => p.id === projectId);
  const sprint = useListSprintsQuery(projectId).data?.find((s) => s.status === 'active');
  const board = useGetBoardQuery(projectId).data ?? [];
  const inSprint = board.flatMap((c) => c.issues).filter((i) => i.sprintId === sprint?.id);
  const done = inSprint.filter((i) => i.status === 'done').length;
  const allDone = inSprint.length > 0 && done === inSprint.length;
  const members = useGetProjectMembersQuery(projectId).data ?? [];
  const date = (value: string) => new Date(`${value.slice(0, 10)}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <header className="ph">
      <div key={projectId}>
        <h1>{project?.name}</h1>
        <p>
          <span className="ph-item"><Hash size={14} aria-hidden="true" />Key: <b>{project?.key}</b></span>
          {sprint && <>
            <span className="ph-item"><CalendarDays size={14} aria-hidden="true" />{sprint.name}: <b>{date(sprint.startDate)} to {date(sprint.endDate)}</b></span>
            {allDone
              ? <NavLink className="ph-done" title="Go to Backlog to finish the sprint" to={`/projects/${projectId}/backlog`}>Sprint tasks done</NavLink>
              : <em>In progress</em>}
          </>}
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
        {TABS.map(([path, label, glyph]) => (
          <NavLink key={path} to={`/projects/${projectId}/${path}`}>{glyph}{label}</NavLink>
        ))}
      </div>
    </nav>
  );
}
