import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownRight, Columns3, Layers, ListChecks, Users } from 'lucide-react';
import './projectTabs.css';
import { useGetBoardQuery } from '../../app/api';

const URGENCY: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
// Work closest to finished comes first.
const STAGES = [
  ['in_review', 'Review'],
  ['in_progress', 'Finish'],
  ['to_do', 'Start on'],
] as const;

// Names the one issue to pick up next, and takes you to it.
function NextUp({ projectId }: { projectId: string }) {
  const { data } = useGetBoardQuery(projectId);
  const navigate = useNavigate();
  if (!data?.some((c) => c.issues.length)) return null;
  const found = STAGES.map(([status, label]) => ({ status, label, issues: data.find((c) => c.status === status)?.issues ?? [] }))
    .find((s) => s.issues.length);
  if (!found) return <p className="next-clear">All clear. Nothing is waiting on you.</p>;
  const issue = [...found.issues].sort((a, b) => (URGENCY[a.priority] ?? 4) - (URGENCY[b.priority] ?? 4) || a.number - b.number)[0];

  const show = () => {
    const card = document.getElementById(`card-${issue.id}`);
    // A search or filter can hide the card, so open the issue instead.
    if (!card) return navigate(`/projects/${projectId}/issues/${issue.id}`);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    card.querySelector('a')?.focus({ preventScroll: true });
    if (!calm) card.animate([{ scale: 1 }, { scale: 1.06, outline: '3px solid #7c2438' }, { rotate: '-1.5deg' }, { rotate: '1.5deg' }, { scale: 1, outline: '3px solid transparent' }], { duration: 900, easing: 'ease-out' });
  };

  return (
    <button type="button" className="next" data-stage={found.status} onClick={show}>
      <i aria-hidden="true"><ArrowDownRight size={20} /></i>
      <span>
        <small>{found.label}</small>
        <strong key={issue.id}>{issue.title}</strong>
      </span>
    </button>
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
          <NextUp projectId={projectId} />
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
