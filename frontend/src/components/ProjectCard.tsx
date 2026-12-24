import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowRight, ListChecks, Users } from 'lucide-react';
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

  return (
    <article className="project-card" style={{ animationDelay: `${index * 70}ms` }}>
      <div className="card-top">
        <span className="monogram">{project.key.slice(0, 2)}</span>
        {mine > 0 && <span className="pill">{mine} assigned to you</span>}
      </div>
      <h3>
        {/* stretched link: the whole card opens the board */}
        <Link to={`${base}/board`} className="card-link">{project.name}</Link>
      </h3>
      <p>{project.description || 'No description yet.'}</p>

      {columns && (
        <>
          <div className="progress-text">
            <span>{issues.length ? `${done} of ${issues.length} done` : 'No issues yet'}</span>
            <strong>{percent}%</strong>
          </div>
          <div className="progress" role="progressbar" aria-label="Progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${percent}%` }} />
          </div>
          <div className="chips">
            {columns.map((c) => (
              <span key={c.status} className={`chip ${c.status}`}>
                {LABELS[c.status]} {c.issues.length}
              </span>
            ))}
          </div>
        </>
      )}

      <div className="project-actions">
        <Link to={`${base}/issues`}><ListChecks size={15} /> Issues</Link>
        <Link to={`${base}/members`}><Users size={15} /> Members</Link>
        <span className="go">Open board <ArrowRight size={15} /></span>
      </div>
    </article>
  );
}
