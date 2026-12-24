import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Check } from 'lucide-react';
import { api } from '../app/api';
import type { RootState } from '../app/store';
import './WorkTiles.css';

const ORDER = ['done', 'in_review', 'in_progress', 'to_do'];
const KEY = { done: 'Done', in_review: 'In review', in_progress: 'In progress', to_do: 'To do' };

// One tile per issue, read from the boards the project cards already load.
export function WorkTiles({ projectIds }: { projectIds: string[] }) {
  const state = useSelector((s: RootState) => s);
  const issues = projectIds
    .flatMap((projectId) =>
      (api.endpoints.getBoard.select(projectId)(state).data ?? [])
        .flatMap((c) => c.issues)
        .map((issue) => ({ ...issue, projectId })),
    )
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

  return (
    <figure className="work">
      <figcaption>
        {issues.length
          ? `Your issues: ${issues.filter((i) => i.status === 'done').length} of ${issues.length} done`
          : 'Your issues will appear here as squares'}
      </figcaption>
      <div className="tiles">
      {/* one row keeps the two sides aligned */}
      {issues.slice(0, 8).map((i, n) => (
        <Link
          key={i.id}
          to={`/projects/${i.projectId}/issues/${i.id}`}
          className={`tile ${i.status}`}
          style={{ animationDelay: `${n * 30}ms` }}
          title={`${i.key} · ${i.title} (${i.status.replaceAll('_', ' ')})`}
          aria-label={`${i.key} ${i.title}, ${i.status.replaceAll('_', ' ')}`}
        >
          {i.status === 'done' && <Check size={13} strokeWidth={3} />}
        </Link>
      ))}
        {issues.length > 8 && <span className="more">+{issues.length - 8}</span>}
      </div>
      <ul className="tile-key">
        {Object.entries(KEY).map(([status, label]) => (
          <li key={status}><span className={`swatch tile ${status}`} />{label}</li>
        ))}
      </ul>
    </figure>
  );
}
