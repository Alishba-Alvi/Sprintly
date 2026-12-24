import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  useListIssuesQuery,
  useUpdateIssueMutation,
  useListSprintsQuery,
  useCreateSprintMutation,
  useChangeSprintMutation,
  type Issue,
  type Sprint,
} from '../app/api';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { StatusBadge } from '../components/ui/Badge';

const field = {
  padding: 'var(--space-2) var(--space-3)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 6,
  font: 'inherit',
};
const row = { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'center' } as const;

export default function BacklogPage() {
  const { projectId = '' } = useParams();
  useDocumentTitle('Backlog');
  const { canWrite, isLead } = useProjectRole(projectId);
  const issues = useListIssuesQuery({ projectId, limit: 100 });
  const sprints = useListSprintsQuery(projectId);
  const [updateIssue, moving] = useUpdateIssueMutation();
  const [createSprint, creating] = useCreateSprintMutation();
  const [changeSprint, changing] = useChangeSprintMutation();
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '' });

  const all = issues.data?.data ?? [];
  const open = (sprints.data ?? []).filter((s) => s.status !== 'completed');
  const hasActive = open.some((s) => s.status === 'active');

  const list = (items: Issue[]) =>
    items.length === 0 ? (
      <p style={{ color: 'var(--text-secondary)' }}>No issues here.</p>
    ) : (
      items.map((issue) => (
        <div key={issue.id} style={{ ...row, padding: 'var(--space-2) 0', borderTop: '1px solid var(--border-subtle)' }}>
          <Link to={`/projects/${projectId}/issues/${issue.id}`} style={{ flex: 1, minWidth: 200 }}>
            {issue.key} {issue.title}
          </Link>
          <StatusBadge status={issue.status} />
          {canWrite && (
            <select
              aria-label={`Sprint for ${issue.key}`}
              style={field}
              disabled={moving.isLoading}
              value={issue.sprintId ?? ''}
              onChange={(e) =>
                updateIssue({ projectId, issueId: issue.id, body: { sprintId: e.target.value || null } })
              }
            >
              <option value="">Backlog</option>
              {open.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
        </div>
      ))
    );

  const action = (s: Sprint) => {
    if (!isLead) return null;
    const start = s.status === 'planned';
    return (
      <Button
        variant={start ? 'primary' : 'secondary'}
        disabled={start && hasActive}
        loading={changing.isLoading}
        onClick={() => changeSprint({ projectId, sprintId: s.id, action: start ? 'start' : 'complete' })}
      >
        {start ? 'Start sprint' : 'Complete sprint'}
      </Button>
    );
  };

  return (
    <div>
      <PageHeader
        title="Backlog"
        subtitle="Plan sprints and choose which issues go into them."
        breadcrumbs={[{ label: 'Projects', to: '/projects' }, { label: 'Backlog' }]}
      />
      <div style={{ padding: 'var(--space-6)', display: 'grid', gap: 'var(--space-5)' }}>
        {(issues.isError || sprints.isError) && <ErrorBanner message="Could not load the backlog." />}
        {(moving.isError || creating.isError || changing.isError) && (
          <ErrorBanner message="That did not work. Check the dates and try again." />
        )}
        {(issues.isLoading || sprints.isLoading) && <p>Loading…</p>}

        {open.map((s) => (
          <Card key={s.id} padding="lg">
            <div style={{ ...row, justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
              <h3>
                {s.name} ({s.status}) · {s.startDate} to {s.endDate}
              </h3>
              {action(s)}
            </div>
            {list(all.filter((i) => i.sprintId === s.id))}
          </Card>
        ))}

        <Card padding="lg">
          <h3 style={{ marginBottom: 'var(--space-3)' }}>Backlog</h3>
          {list(all.filter((i) => !i.sprintId && i.status !== 'done'))}
          {(issues.data?.total ?? 0) > 100 && <p>Only the first 100 issues of the project are checked.</p>}
        </Card>

        {isLead && (
          <Card padding="lg">
            <h3 style={{ marginBottom: 'var(--space-3)' }}>New sprint</h3>
            <div style={row}>
              <input style={field} placeholder="Sprint name" aria-label="Sprint name" maxLength={100}
                value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <input style={field} type="date" aria-label="Start date"
                value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              <input style={field} type="date" aria-label="End date" min={form.startDate}
                value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              <Button
                variant="primary"
                loading={creating.isLoading}
                disabled={!form.name.trim() || !form.startDate || !form.endDate}
                onClick={async () => {
                  const result = await createSprint({ projectId, ...form });
                  if (!('error' in result)) setForm({ name: '', startDate: '', endDate: '' });
                }}
              >
                Create sprint
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
