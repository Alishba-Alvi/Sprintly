import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { api, useListActivityQuery, type Issue } from '../app/api';
import type { RootState } from '../app/store';

const STATUS: Record<string, string> = { to_do: 'Not started', in_progress: 'In progress', in_review: 'In review', done: 'Completed' };
const when = (v: string) => new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// One issue's slice of the real activity log, with the person's name.
export function Activity({ issue }: { issue: Issue }) {
  const { data } = useListActivityQuery({ projectId: issue.projectId, issueId: issue.id, limit: 3 });
  const members = api.useGetProjectMembersQuery(issue.projectId).data;
  const me = useSelector((s: RootState) => s.auth.user?.id);
  return data?.data.map((e) => (
    <li key={e.id} className={issue.status} style={{ order: -Math.floor(Date.parse(e.createdAt) / 1000) }}>
      <Link to={`/projects/${issue.projectId}/issues/${issue.id}`}>
        <strong>{e.actorId === me ? 'You' : members?.find((m) => m.userId === e.actorId)?.user.name ?? 'Someone'}</strong>{' '}
        {e.action === 'created' ? `created ${issue.key}` : e.action === 'assigned' ? `changed who’s on ${issue.key}` : `moved ${issue.key} to ${STATUS[e.toValue ?? ''] ?? 'a new status'}`}
        <small>{issue.title} · {when(e.createdAt)}</small>
      </Link>
    </li>
  ));
}
