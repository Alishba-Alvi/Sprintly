import { NavLink, useLocation } from 'react-router-dom';
import { Columns3, Layers, ListChecks, Users } from 'lucide-react';
import './projectTabs.css';
import { useGetBoardQuery } from '../../app/api';

// Live progress ring that takes the place of the old page title.
function BoardPulse({ projectId }: { projectId: string }) {
  const { data } = useGetBoardQuery(projectId);
  const total = data?.reduce((n, c) => n + c.issues.length, 0) ?? 0;
  const done = data?.find((c) => c.status === 'done')?.issues.length ?? 0;
  if (!total) return null;
  const pct = Math.round((done / total) * 100);
  const count = (status: string) => data?.find((c) => c.status === status)?.issues.length ?? 0;
  const review = count('in_review');
  const active = count('in_progress');
  const todo = count('to_do');
  // Lead with the work closest to finished: review, then in progress, then to do.
  const next = review
    ? `${review} ${review === 1 ? 'issue needs' : 'issues need'} review`
    : active
      ? `${active} ${active === 1 ? 'issue' : 'issues'} in progress`
      : todo
        ? `${todo} ${todo === 1 ? 'issue' : 'issues'} ready to start`
        : 'Everything is done';
  return (
    <div className="pulse">
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" />
        <circle cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${pct} 100`} />
      </svg>
      <b>{pct}%</b>
      <p><strong>{next}</strong><span>{total - done} open, {done} of {total} done</span></p>
    </div>
  );
}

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
      {onBoard && (
        <>
          <h1 className="sr">Board</h1>
          <BoardPulse projectId={projectId} />
        </>
      )}
      <div>
        {TABS.map(([path, label, Icon]) => (
          <NavLink key={path} to={`/projects/${projectId}/${path}`}><Icon size={15} />{label}</NavLink>
        ))}
      </div>
    </nav>
  );
}
