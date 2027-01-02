import { useEffect, useId, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowsInSimple, ArrowsOutSimple, BookmarkSimple, Bug, CalendarBlank, CaretDoubleUp, CaretDown, CaretUp, Check, CheckSquare, Circle, Equals, Flag, Lightning, Shapes, Tag, Trash, User, UserCircle, X } from '@phosphor-icons/react';
import {
  useDeleteIssueMutation, useGetBoardQuery, useGetIssueQuery, useGetLabelsQuery, useGetProjectMembersQuery, useGetMyProjectsQuery,
  useListIssuesQuery, useTransitionIssueMutation, useUpdateIssueMutation, useCreateLabelMutation,
} from '../app/api';
import type { Issue } from '../app/api';
import type { RootState } from '../app/store';
import { apiError } from '../utils/api-error';
import { formatRelativeTime, resolveMemberName } from '../utils/issue-activity';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ConfirmDialog } from '../components/issues/ConfirmDialog';
import { Conversation } from '../components/issues/Conversation';
import { ALLOWED_TRANSITIONS, STATUS_LABELS } from '../utils/issue-status';
import './issueDetail.css';

const TYPES = { task: CheckSquare, bug: Bug, story: BookmarkSimple, epic: Lightning } as const;
const STEPS: Issue['status'][] = ['to_do', 'in_progress', 'in_review', 'done'];
const PRIORITIES = {
  critical: [CaretDoubleUp, '#b3261e'], high: [CaretUp, '#c2571a'], medium: [Equals, '#96700a'], low: [CaretDown, '#2563a8'],
} as const;
const TYPE_TONES = { task: '#2f4a6d', bug: '#8e2437', story: '#2f6650', epic: '#1f6a72' } as const;
const cap = (text: string) => text[0].toUpperCase() + text.slice(1);

type Option = { value: string; label: string; mark: React.ReactNode };

// A dropdown in the card's own style, on the native popover (Escape and outside clicks close it).
function Pick({ label, icon, value, options, disabled, onPick }: { label: string; icon?: React.ReactNode; value: string; options: Option[]; disabled?: boolean; onPick: (value: string) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);
  return (
    <div className="is-field">
      <span>{icon}{label}</span>
      <button type="button" className="is-pick" disabled={disabled} popoverTarget={id} aria-label={`${label}: ${current?.label ?? 'None'}`}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const menu = list.current!;
          const height = Math.min(options.length * 36 + 10, 260);
          menu.style.left = `${box.left}px`;
          menu.style.top = `${box.bottom + height + 8 > window.innerHeight ? box.top - height - 4 : box.bottom + 4}px`;
        }}>
        {current?.mark}<em>{current?.label ?? 'None'}</em>{!disabled && <CaretDown size={12} />}
      </button>
      <div ref={list} id={id} popover="auto" className="is-menu">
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

// The order of the issue links on screen when one was opened, so the arrows can follow that list.
let listOrder: string[] = [];
window.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('main a[href*="/issues/"]')) return;
  const ids = Array.from(document.querySelectorAll('main a[href*="/issues/"]'), (a) => a.getAttribute('href')!.split('/issues/')[1]);
  listOrder = [...new Set(ids.filter((id) => id !== 'new'))];
}, true);

function IssueDetailPage() {
  const { projectId = '', issueId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const { canWrite, isLead } = useProjectRole(projectId);
  const { currentData, error } = useGetIssueQuery({ projectId, issueId });
  const { data: board } = useGetBoardQuery(projectId);
  const issue = currentData ?? board?.flatMap((c) => c.issues).find((i) => i.id === issueId);
  const project = useGetMyProjectsQuery().data?.find((p) => p.id === projectId);
  const { data: members = [] } = useGetProjectMembersQuery(projectId);
  const { data: epics } = useListIssuesQuery({ projectId, type: 'epic', limit: 100 });
  const { data: labels = [] } = useGetLabelsQuery(projectId);
  const [updateIssue] = useUpdateIssueMutation();
  const [transition] = useTransitionIssueMutation();
  const [deleteIssue] = useDeleteIssueMutation();
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const [confirming, setConfirming] = useState('');
  const [failed, setFailed] = useState('');
  const [heading, setHeading] = useState<{ id: string; text: string } | null>(null);
  const [discard, setDiscard] = useState<{ then: () => void } | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [createLabel, addingLabel] = useCreateLabelMutation();

  useDocumentTitle(issue ? `${issue.key} · ${issue.title}` : 'Issue');

  const from = (location.state as { from?: string } | null)?.from;
  const order = from && listOrder.includes(issueId) ? listOrder : board?.flatMap((c) => c.issues.map((i) => i.id)) ?? [];
  const at = order.indexOf(issueId);
  // Typed but unsaved text is never thrown away without asking.
  const unsaved = (draft?.id === issueId && draft.text !== (issue?.description ?? ''))
    || (heading?.id === issueId && heading.text !== issue?.title);
  const guard = (then: () => void) => (unsaved ? setDiscard({ then }) : then());
  const go = (step: number) => {
    const next = order[at + step];
    if (next) guard(() => {
      setFailed('');
      setConfirming('');
      setNewLabel('');
      navigate(`/projects/${projectId}/issues/${next}`, { replace: true, state: location.state });
    });
  };
  // Back to wherever the card was opened from; a direct link falls back to the board.
  const leave = () => (location.key === 'default' ? navigate(`/projects/${projectId}/board`) : navigate(-1));

  const close = () => guard(leave);

  useEffect(() => {
    const el = dialog.current;
    if (!el || el.open) return;
    el.style.setProperty('--from-x', `${lastClick.x - window.innerWidth / 2}px`);
    el.style.setProperty('--from-y', `${lastClick.y - window.innerHeight / 2}px`);
    // From the issue list on a wide screen it docks beside the list; otherwise it is a modal.
    if (from === 'issues' && window.matchMedia('(min-width: 1180px)').matches) {
      el.dataset.dock = '';
      el.show();
    } else el.showModal();
    el.focus();
  }, []);

  // A docked panel is not modal and focus may be on the list, so Escape is heard on the window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dialog.current && 'dock' in dialog.current.dataset && !(e.target as HTMLElement).closest('input, textarea, [popover], dialog dialog')) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const run = async (request: { unwrap: () => Promise<unknown> }) => {
    setFailed('');
    try { await request.unwrap(); return true; } catch (err) { setFailed(apiError(err, 'That change could not be saved.')); return false; }
  };
  const save = (body: Record<string, unknown>) => run(updateIssue({ projectId, issueId, body }));

  const me = useSelector((s: RootState) => s.auth.user?.id);
  const step = issue ? STEPS.indexOf(issue.status) : 0;
  const [wide, setWide] = useState(false);
  const next = issue && canWrite && issue.status !== 'done' ? STEPS[STEPS.indexOf(issue.status) + 1] : undefined;
  const action = { to_do: 'Start', in_progress: 'Send to review', in_review: 'Mark done', done: '' };
  const writing = draft?.id === issueId ? draft.text : null;
  const mine = (issue?.labels ?? []).map((l) => l.id);

  return (
    <dialog ref={dialog} className={wide ? 'is is-wide' : 'is'} tabIndex={-1} aria-label={issue?.title ?? 'Issue'} data-status={issue?.status}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches('input, textarea, select') || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        go(e.key === 'ArrowUp' ? -1 : 1);
      }}>
      <div className="is-box">
        <header>
          <button type="button" aria-label={wide ? 'Narrow panel' : 'Widen panel'} title={wide ? 'Narrow' : 'Widen'} onClick={() => setWide(!wide)}>{wide ? <ArrowsInSimple size={17} weight="bold" /> : <ArrowsOutSimple size={17} weight="bold" />}</button>
          {at >= 0 && (
            <nav aria-label="Move between issues">
              <button type="button" aria-label="Previous issue" title="Previous (↑)" disabled={at === 0} onClick={() => go(-1)}><CaretUp size={15} weight="bold" /></button>
              <button type="button" aria-label="Next issue" title="Next (↓)" disabled={at === order.length - 1} onClick={() => go(1)}><CaretDown size={15} weight="bold" /></button>
            </nav>
          )}
          <span className="is-crumb">
            {project?.name && <>{project.name}<b>/</b></>}
            {issue && (() => { const Icon = TYPES[issue.type]; return <Icon size={16} weight="fill" color={TYPE_TONES[issue.type]} />; })()}
            {issue?.key}
          </span>
          {isLead && issue && (
            <button type="button" className="is-trash" aria-label="Delete issue" title="Delete issue" onClick={() => setConfirming(issueId)}>
              <Trash size={17} weight="duotone" />
            </button>
          )}
          <button type="button" aria-label="Close" onClick={close}><X size={17} weight="bold" /></button>
        </header>

        {!issue ? (
          <p className="is-wait">{error ? 'Could not load this issue. It may have been deleted.' : 'Loading…'}</p>
        ) : (
          <div className="is-body" key={issueId}>
            <section className="is-top">
              <div className="is-title">
                {heading?.id !== issueId ? (
                  <h1>
                    {canWrite ? <button type="button" title="Edit title" onClick={() => setHeading({ id: issueId, text: issue.title })}>{issue.title}</button> : issue.title}
                  </h1>
                ) : (
                  <form className="is-editor" onSubmit={async (e) => {
                    e.preventDefault();
                    const title = heading.text.trim();
                    if (title && (title === issue.title || await save({ title }))) setHeading(null);
                  }}>
                    <input autoFocus aria-label="Title" maxLength={200} value={heading.text} aria-invalid={!heading.text.trim()}
                      onChange={(e) => setHeading({ id: issueId, text: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setHeading(null); } }} />
                    <div className="is-actions">
                      <small>{heading.text.trim() ? `${heading.text.length}/200` : 'A title is required.'}</small>
                      <button type="button" onClick={() => setHeading(null)}>Cancel</button>
                      <button type="submit" className="is-go" disabled={!heading.text.trim()}>Save</button>
                    </div>
                  </form>
                )}
              </div>
              <div className="is-bar">
                <Pick label="Status" value={issue.status} disabled={!canWrite}
                  onPick={(v) => run(transition({ projectId, issueId, status: v as Issue['status'] }))}
                  options={STEPS.filter((step) => step === issue.status || ALLOWED_TRANSITIONS[issue.status].includes(step))
                    .map((step) => ({ value: step, label: STATUS_LABELS[step], mark: <i className="is-dot" data-s={step} /> }))} />
              {next && (
                <button type="button" className="is-move" onClick={() => run(transition({ projectId, issueId, status: next }))}>
                  {action[issue.status]}
                </button>
              )}
              </div>
              <h2 className="is-label">Description</h2>
              {writing === null ? (
                <button type="button" className="is-about" disabled={!canWrite} onClick={() => setDraft({ id: issueId, text: issue.description ?? '' })}>
                  {issue.description || (canWrite ? 'Add a description…' : 'No description.')}
                </button>
              ) : (
                <form className="is-editor" onSubmit={async (e) => { e.preventDefault(); if (await save({ description: writing })) setDraft(null); }}>
                  <textarea autoFocus rows={4} aria-label="Description" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setDraft(null); } }} placeholder="Describe the work, the goal and when it counts as done…" value={writing} onChange={(e) => setDraft({ id: issueId, text: e.target.value })} />
                  <div className="is-actions">
                    <button type="button" onClick={() => setDraft(null)}>Cancel</button>
                    <button type="submit" className="is-go">Save</button>
                  </div>
                </form>
              )}

              {failed && <p className="is-error" role="alert">{failed}</p>}
            </section>

            <aside className="is-side" aria-label="Details">
              <h2>Details<small>Step {step + 1} of {STEPS.length}</small></h2>
              <ol className="is-steps" aria-label="Progress">
                {STEPS.map((s, i) => (
                  <li key={s} data-on={i <= step || undefined} aria-current={i === step ? 'step' : undefined}>{STATUS_LABELS[s]}</li>
                ))}
              </ol>
              <div className="is-fields">
                <Pick label="Assignee" icon={<UserCircle size={14} weight="duotone" />} value={issue.assigneeId ?? ''} disabled={!canWrite} onPick={(v) => save({ assigneeId: v || null })}
                  options={[{ value: '', label: 'Unassigned', mark: <User size={16} /> },
                    // Someone who has since left the project still shows as the assignee.
                    ...(issue.assigneeId && members.length && !members.some((m) => m.userId === issue.assigneeId)
                      ? [{ value: issue.assigneeId, label: 'Former member', mark: <User size={16} /> }] : []),
                    ...members.map((m) => ({ value: m.userId, label: m.user.name, mark: <i className="is-face">{m.user.name.slice(0, 1).toUpperCase()}</i> }))]} />
                <Pick label="Priority" icon={<Flag size={14} weight="duotone" />} value={issue.priority} disabled={!canWrite} onPick={(v) => save({ priority: v })}
                  options={(['critical', 'high', 'medium', 'low'] as const).map((p) => {
                    const [Icon, color] = PRIORITIES[p];
                    return { value: p, label: cap(p), mark: <Icon size={15} weight="bold" color={color} /> };
                  })} />
                <Pick label="Points" icon={<Flag size={14} weight="duotone" />} value={String(issue.storyPoints ?? '')} disabled={!canWrite} onPick={(v) => save({ storyPoints: v ? Number(v) : null })}
                  options={['', '1', '2', '3', '5', '8', '13'].map((n) => ({ value: n, label: n || 'Not estimated', mark: <Circle size={15} /> }))} />
                <Pick label="Type" icon={<Shapes size={14} weight="duotone" />} value={issue.type} disabled={!canWrite} onPick={(v) => save({ type: v })}
                  options={(['task', 'bug', 'story', 'epic'] as const).map((t) => {
                    const Icon = TYPES[t];
                    return { value: t, label: cap(t), mark: <Icon size={15} weight="duotone" color={TYPE_TONES[t]} /> };
                  })} />
                {issue.type !== 'epic' && (
                  <Pick label="Epic" icon={<Lightning size={14} weight="duotone" />} value={issue.epicId ?? ''} disabled={!canWrite} onPick={(v) => save({ epicId: v || null })}
                    options={[{ value: '', label: 'No epic', mark: <Circle size={15} /> },
                      ...(epics?.data ?? []).filter((x) => x.id !== issueId).map((x) => ({ value: x.id, label: x.title, mark: <Lightning size={15} weight="duotone" color={TYPE_TONES.epic} /> }))]} />
                )}
                <div className="is-field">
                  <span><CalendarBlank size={14} weight="duotone" />Created</span>
                  <p>{new Date(issue.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}<small>{formatRelativeTime(issue.createdAt)}</small></p>
                </div>
                <div className="is-field">
                  <span><User size={14} weight="duotone" />Reporter</span>
                  <p>{resolveMemberName(issue.reporterId, members)}</p>
                </div>
                <div className="is-field">
                  <span><CalendarBlank size={14} weight="duotone" />Updated</span>
                  <p>{formatRelativeTime(issue.updatedAt)}</p>
                </div>
                {(labels.length > 0 || canWrite) && (
                  <div className="is-field">
                    <span><Tag size={14} weight="duotone" />Labels</span>
                    <div className="is-labels">
                      {labels.map((l) => (
                        <button key={l.id} type="button" disabled={!canWrite} aria-pressed={mine.includes(l.id)}
                          onClick={() => save({ labelIds: mine.includes(l.id) ? mine.filter((id) => id !== l.id) : [...mine, l.id] })}>
                          {l.name}
                        </button>
                      ))}
                      {canWrite && (
                        <form onSubmit={async (e) => {
                          e.preventDefault();
                          const name = newLabel.trim();
                          if (!name || addingLabel.isLoading) return;
                          setFailed('');
                          try {
                            const label = await createLabel({ projectId, name }).unwrap();
                            setNewLabel('');
                            await save({ labelIds: [...mine, label.id] });
                          } catch (err) { setFailed(apiError(err, 'Could not add the label.')); }
                        }}>
                          <input aria-label="New label" placeholder="+ New label" maxLength={30} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {canWrite && me && issue.assigneeId !== me && members.some((m) => m.userId === me) && (
                <button type="button" className="is-mine" onClick={() => save({ assigneeId: me })}><UserCircle size={16} weight="duotone" />Assign to me</button>
              )}
            </aside>

            <Conversation projectId={projectId} issueId={issueId} canWrite={canWrite} isLead={isLead} />
          </div>
        )}
      </div>
      {discard && (
        <ConfirmDialog title="Discard your changes?" text="The text you typed hasn’t been saved." action="Discard" cancelLabel="Keep editing"
          onCancel={() => setDiscard(null)}
          onConfirm={() => { const { then } = discard; setDiscard(null); setDraft(null); setHeading(null); then(); }} />
      )}
      {issue && confirming === issueId && (
        <ConfirmDialog title={`Delete ${issue.key}?`} text={`“${issue.title}” and its comments will be permanently deleted. This can’t be undone.`} action="Delete issue"
          onCancel={() => setConfirming('')}
          onConfirm={async () => { setConfirming(''); if (await run(deleteIssue({ projectId, issueId }))) close(); }} />
      )}
    </dialog>
  );
}

export default IssueDetailPage;
