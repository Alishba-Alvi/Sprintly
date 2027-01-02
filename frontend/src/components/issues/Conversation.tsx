import { Fragment, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { ArrowsLeftRight, ChatCircleDots, ClockCounterClockwise, PaperPlaneRight, PencilSimple, Sparkle, Trash, UserPlus } from '@phosphor-icons/react';
import { useCreateCommentMutation, useDeleteCommentMutation, useGetProjectMembersQuery, useListActivityQuery, useListCommentsQuery, useUpdateCommentMutation } from '../../app/api';
import type { RootState } from '../../app/store';
import { formatRelativeTime, resolveMemberName } from '../../utils/issue-activity';
import { STATUS_LABELS } from '../../utils/issue-status';
import { ConfirmDialog } from './ConfirmDialog';
import './conversation.css';

const status = (raw: string | null) => (STATUS_LABELS as Record<string, string>)[raw ?? ''] ?? raw;

const hue = (name: string) => [...name].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 360, 7);
const day = (at: string) => {
  const date = new Date(at).toDateString();
  if (date === new Date().toDateString()) return 'Today';
  if (date === new Date(Date.now() - 86400000).toDateString()) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/** Comments and Activity tabs, oldest first like a chat, with the reply box at the bottom. */
export function Conversation({ projectId, issueId, canWrite, isLead }: { projectId: string; issueId: string; canWrite: boolean; isLead: boolean }) {
  const user = useSelector((s: RootState) => s.auth.user);
  const me = user?.id;
  const { data: members } = useGetProjectMembersQuery(projectId);
  const comments = useListCommentsQuery({ projectId, issueId, page: 1, limit: 100 });
  const [depth, setDepth] = useState(20);
  const activity = useListActivityQuery({ projectId, issueId, page: 1, limit: depth });
  const [create, creating] = useCreateCommentMutation();
  const [update] = useUpdateCommentMutation();
  const [remove] = useDeleteCommentMutation();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [failed, setFailed] = useState('');
  const [doomed, setDoomed] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState<string[]>([]);

  const shownTab = history ? activity : comments;
  const events = activity.currentData?.total ?? 0;
  const notes = comments.currentData?.total ?? 0;
  const items = (history
    ? (activity.currentData?.data ?? []).map((a) => ({ at: a.createdAt, comment: null, event: a }))
    : (comments.currentData?.data ?? []).map((c) => ({ at: c.createdAt, comment: c, event: null }))
  ).sort((a, b) => a.at.localeCompare(b.at));

  // Three or more moves in a row by one person on one day fold into a single line.
  const groups = new Map<number, number>();
  const moved = (i: number) => items[i]?.event?.action === 'status_changed';
  for (let i = 0; i < items.length; ) {
    let j = i + 1;
    while (moved(i) && moved(j) && items[j].event!.actorId === items[i].event!.actorId && day(items[j].at) === day(items[i].at)) j++;
    if (j - i >= 3) groups.set(i, j);
    i = j;
  }
  const folded = new Set<number>();
  groups.forEach((to, from) => { if (!open.includes(items[from].event!.id)) for (let i = from; i < to; i++) folded.add(i); });

  // After sending, bring the new message into view.
  const end = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current) return;
    sent.current = false;
    end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [notes]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || creating.isLoading) return;
    setFailed('');
    try {
      if (editing) await update({ projectId, issueId, commentId: editing, body }).unwrap();
      else {
        sent.current = true;
        await create({ projectId, issueId, body }).unwrap();
      }
      setText('');
      setEditing(null);
    } catch (err) {
      // Say why, so a failure can be traced instead of guessed at.
      const { status: code, data } = err as { status?: number | string; data?: { message?: string | string[] } };
      const why = [data?.message].flat()[0];
      setFailed(code === 429 ? 'Too many requests. Wait a minute, then try again.' : `Could not send (${code ?? 'no response'}${why ? `: ${why}` : ''}).`);
    }
  };

  const destroy = async (commentId: string) => {
    setDoomed(null);
    setFailed('');
    try {
      await remove({ projectId, issueId, commentId }).unwrap();
      if (editing === commentId) { setEditing(null); setText(''); }
    } catch {
      setFailed('Could not delete the comment.');
    }
  };

  return (
    <div className="cv">
      <div className="cv-bar">
        <div className="cv-tabs" data-tab={history ? 1 : 0}>
          <button type="button" aria-pressed={!history} onClick={() => setHistory(false)}><ChatCircleDots size={16} weight="duotone" />Comments <b>{notes}</b></button>
          <button type="button" aria-pressed={history} onClick={() => setHistory(true)}><ClockCounterClockwise size={16} weight="duotone" />Activity <b>{events}</b></button>
        </div>
      </div>

      <ol>
        {!history && comments.currentData && !notes && <li className="cv-empty"><ChatCircleDots size={34} weight="duotone" />It’s quiet here. Start the conversation!</li>}
        {shownTab.isFetching && !shownTab.currentData && <li className="cv-wait" aria-label="Loading"><i /><i /><i /></li>}
        {shownTab.isError && (
          <li className="cv-fail" role="alert">Couldn’t load {history ? 'the history' : 'comments'}. <button type="button" onClick={() => void shownTab.refetch()}>Try again</button></li>
        )}
        {items.length > 0 && items.length < (history ? events : notes) && (
          <li className="cv-more">
            Showing the latest {items.length} of {history ? events : notes}
            {history && depth < 100 && <> · <button type="button" onClick={() => setDepth(Math.min(depth + 40, 100))}>Show older</button></>}
          </li>
        )}
        {items.map(({ at, comment, event }, i) => {
          const divider = (i === 0 || day(items[i - 1].at) !== day(at)) && <li className="cv-day">{day(at)}</li>;
          if (event) {
            const to = groups.get(i);
            const shown = to !== undefined && open.includes(event.id);
            const fold = to !== undefined && (
              <li className="cv-fold">
                <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? open.filter((id) => id !== event.id) : [...open, event.id])}>
                  <i aria-hidden="true"><ArrowsLeftRight size={13} weight="bold" /></i>
                  <span><b>{resolveMemberName(event.actorId, members)}</b> moved this {to - i} times · now <b>{status(items[to - 1].event!.toValue)}</b></span>
                  <em>{shown ? 'Hide' : 'Show'}</em>
                </button>
              </li>
            );
            if (folded.has(i)) return <Fragment key={event.id}>{divider}{fold}</Fragment>;
            const who = resolveMemberName(event.actorId, members);
            const what = event.action === 'created' ? 'created this'
              : event.action === 'status_changed' ? `moved this to ${status(event.toValue)}`
              : event.action === 'assigned' ? (!event.toValue ? `unassigned ${resolveMemberName(event.fromValue, members)}`
                : event.fromValue ? `reassigned this from ${resolveMemberName(event.fromValue, members)} to ${resolveMemberName(event.toValue, members)}`
                : `assigned ${resolveMemberName(event.toValue, members)}`)
              : 'updated this';
            const Icon = event.action === 'created' ? Sparkle : event.action === 'status_changed' ? ArrowsLeftRight : event.action === 'assigned' ? UserPlus : PencilSimple;
            return (
              <Fragment key={event.id}>
                {divider}
                {fold}
                <li className="cv-event" data-a={event.action}>
                  <i aria-hidden="true"><Icon size={13} weight="bold" /></i>
                  <span><b>{who}</b> {what} <small>{formatRelativeTime(event.createdAt)}</small></span>
                </li>
              </Fragment>
            );
          }
          const c = comment!;
          const who = resolveMemberName(c.authorId, members);
          const own = c.authorId === me;
          // Messages in a row from one person on one day share a single name and picture.
          const same = !divider && items[i - 1].comment?.authorId === c.authorId;
          return (
            <Fragment key={c.id}>
              {divider}
              <li className={`cv-note${own ? ' own' : ''}${same ? ' same' : ''}${editing === c.id ? ' editing' : ''}`}>
                {!own && <i aria-hidden="true" style={{ '--h': hue(who) } as React.CSSProperties}>{who.slice(0, 1).toUpperCase()}</i>}
                <div>
                  {!own && !same && <b>{who}</b>}
                  <p>{c.body}</p>
                  <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
                </div>
                {canWrite && (own || isLead) && (
                  <span>
                    {own && <button type="button" aria-label="Edit comment" onClick={() => { setEditing(c.id); setText(c.body); box.current?.focus(); }}><PencilSimple size={14} /></button>}
                    <button type="button" aria-label="Delete comment" onClick={() => setDoomed(c.id)}><Trash size={14} /></button>
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
      <div ref={end} />

      {canWrite && !history && (
        <form onSubmit={send}>
          {failed && <p role="alert">{failed}</p>}
          {editing && <p className="cv-editing">Editing message <button type="button" onClick={() => { setEditing(null); setText(''); }}>Cancel</button></p>}
          <div className="cv-box">
            <textarea ref={box} rows={1} maxLength={5000} aria-label="Comment" placeholder="Write a message…" value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
            <button type="submit" aria-label={editing ? 'Save comment' : 'Send comment'} disabled={!text.trim() || creating.isLoading}><PaperPlaneRight size={16} weight="fill" /></button>
          </div>
          <p className="cv-hint">{text.length > 4500 ? `${text.length}/5000 characters` : 'Enter to send · Shift + Enter for a new line'}</p>
        </form>
      )}
      {doomed && (
        <ConfirmDialog title="Delete comment?" text="This comment will be permanently deleted. This can’t be undone." action="Delete comment"
          onCancel={() => setDoomed(null)} onConfirm={() => destroy(doomed)} />
      )}
    </div>
  );
}
