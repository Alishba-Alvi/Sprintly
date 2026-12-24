import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, Layers, ListChecks, Users } from 'lucide-react';
import { useGetBoardQuery } from '../app/api';
import type { RootState } from '../app/store';

const LABELS = { to_do: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' };

interface Props {
  project: { id: string; key: string; name: string; description: string | null };
  index: number;
}

export function ProjectCard({ project, index }: Props) {
  const me = useSelector((state: RootState) => state.auth.user?.id);
  const { data: columns } = useGetBoardQuery(project.id);
  const issues = columns?.flatMap((c) => c.issues) ?? [];
  const done = issues.filter((i) => i.status === 'done').length;
  const mine = issues.filter((i) => i.assigneeId === me && i.status !== 'done').length;
  const percent = issues.length ? Math.round((done / issues.length) * 100) : 0;
  const base = `/projects/${project.id}`;
  // What to pick up next: your work first, then whatever is already moving.
  const open = issues.filter((i) => i.status !== 'done');
  const next = open.find((i) => i.assigneeId === me) ?? open.find((i) => i.status !== 'to_do') ?? open[0];

  return (
    <article className="project-card" style={{ animationDelay: `${index * 70}ms` }}>
      <header className="card-head">
        <span className="monogram">{project.key.slice(0, 2)}</span>
        <div>
          <h3><Link to={`${base}/board`}>{project.name}</Link></h3>
          <p>{project.description || 'No description yet.'}</p>
        </div>
        <span className="ring" style={{ '--p': percent } as React.CSSProperties} aria-label={`${percent}% done`}>
          {percent}%
        </span>
      </header>

      <div className="track" aria-hidden="true">
        {columns?.map((c) => c.issues.length > 0 && <span key={c.status} className={c.status} style={{ flexGrow: c.issues.length }} />)}
      </div>
      <div className="legend">
        {columns?.map((c) => (
          <span key={c.status} className={c.status}>{c.issues.length} {LABELS[c.status].toLowerCase()}</span>
        ))}
      </div>

      {next ? (
        <Link className="next-up" to={`${base}/issues/${next.id}`}>
          <small>{next.assigneeId === me ? 'Your next task' : 'Up next'} · {next.key}</small>
          <span>{next.title}</span>
          <ArrowRight size={16} />
        </Link>
      ) : (
        <Link className="next-up" to={`${base}/issues`}>
          <small>{done ? `All ${done} done` : 'Empty track'}</small>
          <span>{done ? 'Plan what comes next' : 'Add your first issue'}</span>
          <ArrowRight size={16} />
        </Link>
      )}

      <footer className="dock">
        <Link className="dock-main" to={`${base}/board`}>Open board</Link>
        <Link to={`${base}/backlog`} title="Backlog" aria-label="Backlog"><Layers size={17} /></Link>
        <Link to={`${base}/issues`} title="Issues" aria-label="Issues"><ListChecks size={17} /></Link>
        <Link to={`${base}/members`} title="Members" aria-label="Members"><Users size={17} /></Link>
        {mine > 0 && <span className="pill">{mine} yours</span>}
      </footer>
    </article>
  );
}
