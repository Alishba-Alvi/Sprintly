import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookmarkSimple, Bug, CaretDoubleUp, CaretDown, CaretLeft, CaretRight, CaretUp, Check, CheckSquare, Circle, Equals, Lightning, Trash, User, X } from '@phosphor-icons/react';
import {
  useDeleteIssueMutation, useGetBoardQuery, useGetIssueQuery, useGetLabelsQuery, useGetProjectMembersQuery,
  useListActivityQuery, useListIssuesQuery, useTransitionIssueMutation, useUpdateIssueMutation,
} from '../app/api';
import type { Issue } from '../app/api';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Conversation } from '../components/issues/Conversation';
import { ALLOWED_TRANSITIONS, STATUS_LABELS } from '../utils/issue-status';
import './issueDetail.css';

const TYPES = { task: CheckSquare, bug: Bug, story: BookmarkSimple, epic: Lightning } as const;
const STEPS: Issue['status'][] = ['to_do', 'in_progress', 'in_review', 'done'];
const PRIORITIES = {
  critical: [CaretDoubleUp, '#b3261e'], high: [CaretUp, '#c2571a'], medium: [Equals, '#96700a'], low: [CaretDown, '#2563a8'],
} as const;
const TYPE_TONES = { task: '#2f4a6d', bug: '#8e2437', story: '#2f6650', epic: '#5e3a70' } as const;
const cap = (text: string) => text[0].toUpperCase() + text.slice(1);

type Option = { value: string; label: string; mark: React.ReactNode };

// A dropdown in the card's own style, on the native popover (Escape and outside clicks close it).
function Pick({ label, value, options, disabled, onPick }: { label: string; value: string; options: Option[]; disabled?: boolean; onPick: (value: string) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);
  return (
    <div className="is-field">
      <span>{label}</span>
      <button type="button" className="is-pick" disabled={disabled} aria-label={`${label}: ${current?.label ?? 'None'}`}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const menu = list.current!;
          const height = Math.min(options.length * 36 + 10, 260);
          menu.style.left = `${box.left}px`;
          menu.style.top = `${box.bottom + height + 8 > window.innerHeight ? box.top - height - 4 : box.bottom + 4}px`;
          menu.togglePopover();
        }}>
        {current?.mark}<em>{current?.label ?? 'None'}</em>{!disabled && <CaretDown size={12} />}
      </button>
      <div ref={list} popover="auto" className="is-menu">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => { list.current?.hidePopover(); if (o.value !== value) onPick(o.value); }}>
            {o.mark}<em>{o.label}</em>{o.value === value && <Check size={14} weight="bold" />}
          </button>
        ))}
      </div>
    </div>
  );
}

// Where the last click happened, so the card can grow out of it.
let lastClick = { x: 0, y: 0 };
window.addEventListener('pointerdown', (e) => { lastClick = { x: e.clientX, y: e.clientY }; }, true);

function since(date: string) {
  const days = Math.floor((new Date().getTime() - new Date(date).getTime()) / 86400000);
  return days < 1 ? 'since today' : `for ${days} ${days === 1 ? 'day' : 'days'}`;
}

function IssueDetailPage() {
  const { projectId = '', issueId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const { canWrite, isLead } = useProjectRole(projectId);
  const { currentData, error } = useGetIssueQuery({ projectId, issueId });
  const { data: board } = useGetBoardQuery(projectId);
  const issue = currentData ?? board?.flatMap((c) => c.issues).find((i) => i.id === issueId);
  const [dir, setDir] = useState(0);
  const { data: members = [] } = useGetProjectMembersQuery(projectId);
  const { data: activity } = useListActivityQuery({ projectId, issueId, page: 1, limit: 20 });
  const { data: epics } = useListIssuesQuery({ projectId, type: 'epic', limit: 100 });
  const { data: labels = [] } = useGetLabelsQuery(projectId);
  const [updateIssue] = useUpdateIssueMutation();
  const [transition, moving] = useTransitionIssueMutation();
  const [deleteIssue] = useDeleteIssueMutation();
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const [confirming, setConfirming] = useState('');
  const [failed, setFailed] = useState('');

  useDocumentTitle(issue ? `${issue.key} · ${issue.title}` : 'Issue');

  const order = board?.flatMap((c) => c.issues.map((i) => i.id)) ?? [];
  const at = order.indexOf(issueId);
  const go = (step: number) => {
    const next = order[at + step];
    if (next) setDir(step);
    if (next) navigate(`/projects/${projectId}/issues/${next}`, { replace: true, state: location.state });
  };
  // Back to wherever the card was opened from; a direct link falls back to the board.
  const close = () => (location.key === 'default' ? navigate(`/projects/${projectId}/board`) : navigate(-1));

  useEffect(() => {
    const el = dialog.current;
    if (!el || el.open) return;
    el.style.setProperty('--from-x', `${lastClick.x - window.innerWidth / 2}px`);
    el.style.setProperty('--from-y', `${lastClick.y - window.innerHeight / 2}px`);
    el.showModal();
    el.focus();
  }, []);

  const run = async (request: { unwrap: () => Promise<unknown> }) => {
    setFailed('');
    try { await request.unwrap(); return true; } catch { setFailed('That change could not be saved.'); return false; }
  };
  const save = (body: Record<string, unknown>) => run(updateIssue({ projectId, issueId, body }));

  const forward = issue && STEPS[STEPS.indexOf(issue.status) + 1];
  const changed = activity?.data.filter((a) => a.action === 'status_changed').map((a) => a.createdAt).sort().pop();
  const TypeIcon = TYPES[issue?.type ?? 'task'];
  const writing = draft?.id === issueId ? draft.text : null;
  const mine = (issue?.labels ?? []).map((l) => l.id);

  return (
    <dialog ref={dialog} className="is" tabIndex={-1} aria-label={issue?.title ?? 'Issue'} data-status={issue?.status} data-type={issue?.type}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches('input, textarea, select') || !e.key.startsWith('Arrow')) return;
        if (e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
        if (e.key === 'ArrowDown') { e.preventDefault(); go(1); }
      }}>
      <div className="is-box">
        <header>
          <span className="is-type"><TypeIcon size={16} weight="duotone" /></span>
          {issue && <p><b>{issue.key}</b> {STATUS_LABELS[issue.status]} {since(changed ?? issue.createdAt)}</p>}
          {at >= 0 && (
            <nav aria-label="Move between issues">
              <button type="button" aria-label="Previous issue" title="Previous (↑)" disabled={at === 0} onClick={() => go(-1)}><CaretLeft size={14} weight="bold" /></button>
              <span>{at + 1} of {order.length}</span>
              <button type="button" aria-label="Next issue" title="Next (↓)" disabled={at === order.length - 1} onClick={() => go(1)}><CaretRight size={14} weight="bold" /></button>
            </nav>
          )}
          {isLead && issue && (
            <button type="button" className={confirming === issueId ? 'is-danger' : ''} aria-label={confirming === issueId ? 'Confirm delete' : 'Delete issue'}
              onBlur={() => setConfirming('')}
              onClick={async () => {
                if (confirming !== issueId) return setConfirming(issueId);
                if (await run(deleteIssue({ projectId, issueId }))) close();
              }}>
              <Trash size={16} />{confirming === issueId && 'Delete?'}
            </button>
          )}
          <button type="button" aria-label="Close" onClick={close}><X size={16} /></button>
        </header>

        {!issue ? (
          <p className="is-wait">{error ? 'Could not load this issue. It may have been deleted.' : 'Loading…'}</p>
        ) : (
          <div className="is-body" key={issueId} data-dir={dir}>
            <section className="is-work">
              <h1>{issue.title}</h1>

              <ol className="is-journey" aria-label="Progress">
                {STEPS.map((step, n) => {
                  const here = STEPS.indexOf(issue.status);
                  const can = canWrite && !moving.isLoading && ALLOWED_TRANSITIONS[issue.status].includes(step);
                  return (
                    <li key={step} data-state={n < here ? 'past' : n === here ? 'now' : 'next'}>
                      <button type="button" disabled={!can} data-next={(can && n === here + 1) || undefined} aria-current={n === here ? 'step' : undefined}
                        onClick={() => run(transition({ projectId, issueId, status: step }))}>
                        <i>{n < here || (n === here && step === 'done') ? <Check size={14} weight="bold" /> : n + 1}</i>
                        {STATUS_LABELS[step]}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {forward && canWrite && <p className="is-hint">Press <b>{STATUS_LABELS[forward]}</b> to move it forward.</p>}
              {issue.status === 'done' && <p className="is-hint">Done. Nicely finished.</p>}

              <div className="is-fields">
                <Pick label="Priority" value={issue.priority} disabled={!canWrite} onPick={(v) => save({ priority: v })}
                  options={(['critical', 'high', 'medium', 'low'] as const).map((p) => {
                    const [Icon, color] = PRIORITIES[p];
                    return { value: p, label: cap(p), mark: <Icon size={15} weight="bold" color={color} /> };
                  })} />
                <Pick label="Assignee" value={issue.assigneeId ?? ''} disabled={!canWrite} onPick={(v) => save({ assigneeId: v || null })}
                  options={[{ value: '', label: 'Unassigned', mark: <User size={15} /> },
                    ...members.map((m) => ({ value: m.userId, label: m.user.name, mark: <i className="is-face">{m.user.name.slice(0, 1).toUpperCase()}</i> }))]} />
                <Pick label="Type" value={issue.type} disabled={!canWrite} onPick={(v) => save({ type: v })}
                  options={(['task', 'bug', 'story', 'epic'] as const).map((t) => {
                    const Icon = TYPES[t];
                    return { value: t, label: cap(t), mark: <Icon size={15} weight="duotone" color={TYPE_TONES[t]} /> };
                  })} />
                {issue.type !== 'epic' && (
                  <Pick label="Epic" value={issue.epicId ?? ''} disabled={!canWrite} onPick={(v) => save({ epicId: v || null })}
                    options={[{ value: '', label: 'No epic', mark: <Circle size={15} /> },
                      ...(epics?.data ?? []).filter((x) => x.id !== issueId).map((x) => ({ value: x.id, label: x.title, mark: <Lightning size={15} weight="duotone" color={TYPE_TONES.epic} /> }))]} />
                )}
              </div>

              {failed && <p className="is-error" role="alert">{failed}</p>}

              <h2>Description</h2>
              {writing === null ? (
                <button type="button" className="is-about" disabled={!canWrite} onClick={() => setDraft({ id: issueId, text: issue.description ?? '' })}>
                  {issue.description || (canWrite ? 'Click to add one…' : 'No description.')}
                </button>
              ) : (
                <form onSubmit={async (e) => { e.preventDefault(); if (await save({ description: writing })) setDraft(null); }}>
                  <textarea autoFocus rows={5} aria-label="Description" value={writing} onChange={(e) => setDraft({ id: issueId, text: e.target.value })} />
                  <div className="is-actions">
                    <button type="button" className="is-back" onClick={() => setDraft(null)}>Cancel</button>
                    <button type="submit" className="is-go">Save</button>
                  </div>
                </form>
              )}

              {labels.length > 0 && (
                <div className="is-labels" aria-label="Labels">
                  {labels.map((l) => (
                    <button key={l.id} type="button" disabled={!canWrite} aria-pressed={mine.includes(l.id)}
                      onClick={() => save({ labelIds: mine.includes(l.id) ? mine.filter((id) => id !== l.id) : [...mine, l.id] })}>
                      {l.name}
                    </button>
                  ))}
                </div>
              )}

              <footer>
                <span>Created {new Date(issue.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
              </footer>
            </section>

            <aside><Conversation projectId={projectId} issueId={issueId} canWrite={canWrite} isLead={isLead} /></aside>
          </div>
        )}
      </div>
    </dialog>
  );
}

export default IssueDetailPage;
