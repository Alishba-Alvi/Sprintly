import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  api,
  useGetBoardQuery,
  useTransitionIssueMutation,
  type Issue,
} from '../app/api';
import type { AppDispatch } from '../app/store';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge, TypeBadge, PriorityBadge } from '../components/ui/Badge';
import { ALLOWED_TRANSITIONS, STATUS_LABELS, type IssueStatus } from '../utils/issue-status';

interface DragState {
  id: string;
  from: IssueStatus;
}

function BoardCard({
  projectId,
  issue,
  draggable,
  isDragging,
  onDragStart,
  onDragEnd,
}: {
  projectId: string;
  issue: Issue;
  draggable: boolean;
  isDragging: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  return (
    <Link
      to={`/projects/${projectId}/issues/${issue.id}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      style={{
        display: 'block',
        padding: 'var(--space-3)',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        color: 'var(--text-primary)',
        cursor: draggable ? 'grab' : 'pointer',
        opacity: isDragging ? 0.4 : 1,
        transition: 'border-color var(--duration-fast) var(--ease-out)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-strong)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-subtle)';
      }}
    >
      <div
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--text-tertiary)',
          fontWeight: 500,
          marginBottom: 'var(--space-1)',
        }}
      >
        {issue.key}
      </div>
      <div
        style={{
          fontSize: 'var(--text-md)',
          fontWeight: 500,
          marginBottom: 'var(--space-3)',
          wordBreak: 'break-word',
        }}
      >
        {issue.title}
      </div>
      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        <TypeBadge type={issue.type} />
        <PriorityBadge priority={issue.priority} />
      </div>
    </Link>
  );
}

function BoardPage() {
  useDocumentTitle('Board');

  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { canWrite, isReady } = useProjectRole(projectId);

  const { data: columns, isLoading, error } = useGetBoardQuery(projectId!, {
    skip: !projectId,
  });
  const [transitionIssue] = useTransitionIssueMutation();

  const [dragging, setDragging] = useState<DragState | null>(null);
  const [overStatus, setOverStatus] = useState<IssueStatus | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const canDropOn = (to: IssueStatus) =>
    !!dragging && dragging.from !== to && ALLOWED_TRANSITIONS[dragging.from].includes(to);

  const handleDrop = async (to: IssueStatus) => {
    if (!dragging || !projectId) return;
    const { id, from } = dragging;
    setDragging(null);
    setOverStatus(null);

    if (from === to) return;

    if (!ALLOWED_TRANSITIONS[from].includes(to)) {
      const allowed = ALLOWED_TRANSITIONS[from].map((s) => STATUS_LABELS[s]).join(' or ');
      setMoveError(
        `An issue in ${STATUS_LABELS[from]} can only move to ${allowed}, not ${STATUS_LABELS[to]}.`,
      );
      return;
    }

    setMoveError(null);

    // Optimistic move: the card jumps columns immediately. If the server
    // rejects the transition, undo() puts it back.
    const patch = dispatch(
      api.util.updateQueryData('getBoard', projectId, (draft) => {
        const source = draft.find((c) => c.status === from);
        const target = draft.find((c) => c.status === to);
        if (!source || !target) return;
        const index = source.issues.findIndex((i) => i.id === id);
        if (index === -1) return;
        const [issue] = source.issues.splice(index, 1);
        issue.status = to;
        target.issues.push(issue);
      }),
    );

    try {
      await transitionIssue({ projectId, issueId: id, status: to }).unwrap();
    } catch {
      patch.undo();
      setMoveError('Could not move the issue. Please try again.');
    }
  };

  const totalIssues = columns?.reduce((sum, c) => sum + c.issues.length, 0) ?? 0;
  const showNewIssueButton = isReady && canWrite;

  return (
    <div>
      <PageHeader
        title="Board"
        subtitle={
          isReady && !canWrite
            ? 'You have view-only access, so cards cannot be moved.'
            : 'Drag a card to another column to change its status.'
        }
        breadcrumbs={[{ label: 'Projects', to: '/projects' }, { label: 'Board' }]}
        action={
          showNewIssueButton ? (
            <Link to={`/projects/${projectId}/issues/new`}>
              <Button variant="primary">New issue</Button>
            </Link>
          ) : undefined
        }
      />

      <div style={{ padding: 'var(--space-6)' }}>
        {moveError && (
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <ErrorBanner message={moveError} />
          </div>
        )}

        {isLoading && (
          <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>
            Loading board…
          </div>
        )}

        {error && <ErrorBanner message="Failed to load the board. Try refreshing." />}

        {columns && totalIssues === 0 && (
          <EmptyState
            title="No issues yet"
            description={
              showNewIssueButton
                ? 'Create the first issue and it will show up in the To Do column.'
                : 'No issues have been created in this project yet.'
            }
            action={
              showNewIssueButton ? (
                <Link to={`/projects/${projectId}/issues/new`}>
                  <Button variant="primary">Create an issue</Button>
                </Link>
              ) : undefined
            }
          />
        )}

        {columns && totalIssues > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(260px, 1fr))',
              gap: 'var(--space-4)',
              overflowX: 'auto',
              alignItems: 'start',
            }}
          >
            {columns.map((column) => {
              const isValidTarget = canDropOn(column.status);
              const isOver = overStatus === column.status && isValidTarget;
              const dimmed = !!dragging && dragging.from !== column.status && !isValidTarget;

              return (
                <div
                  key={column.status}
                  onDragOver={(e) => {
                    if (!canWrite || !dragging) return;
                    // Always allow the drop event so an invalid move can show
                    // an explanation instead of the browser's snap-back.
                    e.preventDefault();
                    if (overStatus !== column.status) setOverStatus(column.status);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setOverStatus(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDrop(column.status);
                  }}
                  style={{
                    background: 'var(--bg-surface-2)',
                    border: `1px ${isOver ? 'solid' : 'dashed'} ${
                      isOver
                        ? 'var(--accent)'
                        : isValidTarget
                          ? 'var(--accent-border)'
                          : 'var(--border-subtle)'
                    }`,
                    borderRadius: 'var(--radius-md)',
                    padding: 'var(--space-3)',
                    minHeight: 160,
                    opacity: dimmed ? 0.5 : 1,
                    transition:
                      'opacity var(--duration-fast) var(--ease-out), border-color var(--duration-fast) var(--ease-out)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 'var(--space-3)',
                    }}
                  >
                    <StatusBadge status={column.status} />
                    <span
                      style={{
                        fontSize: 'var(--text-sm)',
                        color: 'var(--text-tertiary)',
                        fontWeight: 500,
                      }}
                    >
                      {column.issues.length}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                    {column.issues.map((issue) => (
                      <BoardCard
                        key={issue.id}
                        projectId={projectId!}
                        issue={issue}
                        draggable={canWrite}
                        isDragging={dragging?.id === issue.id}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          // Firefox won't start a drag without some data set.
                          e.dataTransfer.setData('text/plain', issue.id);
                          setMoveError(null);
                          setDragging({ id: issue.id, from: issue.status });
                        }}
                        onDragEnd={() => {
                          setDragging(null);
                          setOverStatus(null);
                        }}
                      />
                    ))}

                    {column.issues.length === 0 && (
                      <div
                        style={{
                          padding: 'var(--space-4) var(--space-2)',
                          textAlign: 'center',
                          fontSize: 'var(--text-sm)',
                          color: 'var(--text-tertiary)',
                        }}
                      >
                        No issues
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default BoardPage;
