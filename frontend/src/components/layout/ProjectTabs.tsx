import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Columns3, Layers, ListChecks, Users } from 'lucide-react';
import './projectTabs.css';
import { useGetBoardQuery } from '../../app/api';

const URGENCY: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
// Work closest to finished comes first.
const STAGES = [
  ['in_review', 'Ready for review'],
  ['in_progress', 'Finish next'],
  ['to_do', 'Start next'],
] as const;

const MOVED = { to_do: 'Back to To Do', in_progress: 'Now in progress', in_review: 'Sent to review', done: 'Just finished' } as Record<string, string>;

// Names the one issue to pick up next, and takes you to it.
function NextUp({ projectId }: { projectId: string }) {
  const { data } = useGetBoardQuery(projectId);
  const navigate = useNavigate();
  // Compare each new board with the last one, so a move can be announced.
  const [seen, setSeen] = useState(data);
  const [moved, setMoved] = useState<{ id: string; status: string } | null>(null);
  if (data !== seen) {
    setSeen(data);
    if (seen && data) {
      const before = new Map(seen.flatMap((c) => c.issues.map((i) => [i.id, c.status] as const)));
      const change = data.flatMap((c) => c.issues.map((i) => ({ id: i.id, status: c.status })))
        .find((i) => before.has(i.id) && before.get(i.id) !== i.status);
      if (change) setMoved(change);
    }
  }
  useEffect(() => {
    if (!moved) return;
    const timer = setTimeout(() => setMoved(null), 3500);
    return () => clearTimeout(timer);
  }, [moved]);
  if (!data?.some((c) => c.issues.length)) return null;
  const found = STAGES.map(([status, label]) => ({ status, label, issues: data.find((c) => c.status === status)?.issues ?? [] }))
    .find((s) => s.issues.length);
  const latest = moved && data.flatMap((c) => c.issues).find((i) => i.id === moved.id);
  if (!found && !latest) return <p className="next-clear">All clear. Nothing is waiting on you.</p>;
  const issue = latest ?? [...found!.issues].sort((a, b) => (URGENCY[a.priority] ?? 4) - (URGENCY[b.priority] ?? 4) || a.number - b.number)[0];
  const label = latest ? MOVED[moved!.status] : found!.label;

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
    <button type="button" className="next" data-stage={latest ? moved!.status : found!.status} onClick={show}>
      <span key={`${label}-${issue.id}`} aria-live="polite">
        <small>{label}</small>
        <strong>{issue.title}</strong>
      </span>
      <b className="next-go" aria-hidden="true"><ArrowRight size={16} strokeWidth={1.5} /></b>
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
          <NextUp key={projectId} projectId={projectId} />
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
