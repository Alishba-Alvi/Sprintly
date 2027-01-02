import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, UserRound } from 'lucide-react';
import { api, useListActivityQuery, type Issue } from '../app/api';
import type { RootState } from '../app/store';

const STATUS: Record<string, string> = { to_do: 'Not started', in_progress: 'In progress', in_review: 'In review', done: 'Completed' };
const when = (v: string) => new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// "5 min ago" for the last day, the date after that.
const ago = (v: string) => {
  const min = Math.floor((Date.now() - Date.parse(v)) / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  return min < 1440 ? `${Math.floor(min / 60)} h ago` : when(v);
};

// One issue's slice of the real activity log, with the person's name.
export function Activity({ issue }: { issue: Issue }) {
  const { data, isLoading, isError } = useListActivityQuery({ projectId: issue.projectId, issueId: issue.id, limit: 3 });
  const members = api.useGetProjectMembersQuery(issue.projectId).data;
  const me = useSelector((s: RootState) => s.auth.user?.id);
  if (isLoading) return <li className="ov-event-wait" aria-label={`Loading activity for ${issue.key}`} />;
  if (isError) return <li className="ov-event-fail">Couldn’t load activity for {issue.key}.</li>;
  return data?.data.map((e) => {
    const Icon = e.action === 'created' ? Plus : e.action === 'assigned' ? UserRound : ArrowRight;
    const moved = e.action !== 'created' && e.action !== 'assigned';
    return (
      <li key={e.id} className={moved ? e.toValue ?? issue.status : issue.status} style={{ order: -Math.floor(Date.parse(e.createdAt) / 1000) }}>
        <i aria-hidden="true"><Icon size={12} /></i>
        <Link to={`/projects/${issue.projectId}/issues/${issue.id}`}>
          <span>
            <strong>{e.actorId === me ? 'You' : members?.find((m) => m.userId === e.actorId)?.user.name ?? 'Someone'}</strong>{' '}
            {e.action === 'created' ? 'created' : e.action === 'assigned' ? 'changed who’s on' : 'moved'} <b>{issue.key}</b>
            {moved && <> to <em>{STATUS[e.toValue ?? ''] ?? 'a new status'}</em></>}
          </span>
          <small title={issue.title}>{issue.title}</small>
          <time dateTime={e.createdAt} title={when(e.createdAt)}>{ago(e.createdAt)}</time>
        </Link>
      </li>
    );
  });
}
