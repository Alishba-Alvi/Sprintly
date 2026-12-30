import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { PencilSimple, Trash } from '@phosphor-icons/react';
import { useCreateCommentMutation, useDeleteCommentMutation, useGetProjectMembersQuery, useListActivityQuery, useListCommentsQuery, useUpdateCommentMutation } from '../../app/api';
import type { RootState } from '../../app/store';
import { formatRelativeTime, resolveMemberName } from '../../utils/issue-activity';
import { STATUS_LABELS } from '../../utils/issue-status';
import { ConfirmDialog } from './ConfirmDialog';

const status = (raw: string | null) => (STATUS_LABELS as Record<string, string>)[raw ?? ''] ?? raw;

/** Comments and Activity tabs, newest first, with the reply box on top. */
export function Conversation({ projectId, issueId, canWrite, isLead }: { projectId: string; issueId: string; canWrite: boolean; isLead: boolean }) {
  const user = useSelector((s: RootState) => s.auth.user);
  const me = user?.id;
  const { data: members } = useGetProjectMembersQuery(projectId);
  const comments = useListCommentsQuery({ projectId, issueId, page: 1, limit: 100 });
  const activity = useListActivityQuery({ projectId, issueId, page: 1, limit: 20 });
  const [create, creating] = useCreateCommentMutation();
  const [update] = useUpdateCommentMutation();
  const [remove] = useDeleteCommentMutation();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [failed, setFailed] = useState('');
  const [doomed, setDoomed] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const events = activity.currentData?.data.length ?? 0;
  const notes = comments.currentData?.data.length ?? 0;
  const items = (history
    ? (activity.currentData?.data ?? []).map((a) => ({ at: a.createdAt, comment: null, event: a }))
    : (comments.currentData?.data ?? []).map((c) => ({ at: c.createdAt, comment: c, event: null }))
  ).sort((a, b) => b.at.localeCompare(a.at));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || creating.isLoading) return;
    setFailed('');
    try {
      if (editing) await update({ projectId, issueId, commentId: editing, body }).unwrap();
      else await create({ projectId, issueId, body }).unwrap();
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
      <div className="cv-tabs">
        <button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>Comments <b>{notes}</b></button>
        <button type="button" aria-pressed={history} onClick={() => setHistory(true)}>Activity <b>{events}</b></button>
      </div>

      {canWrite && !history && (
        <form onSubmit={send}>
          <i aria-hidden="true">{(user?.name ?? '?').slice(0, 1).toUpperCase()}</i>
          <textarea ref={box} rows={1} aria-label="Comment" placeholder="Write a comment…" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
          <button type="submit" disabled={!text.trim() || creating.isLoading}>{editing ? 'Save' : 'Publish'}</button>
          {editing && <button type="button" className="cv-cancel" onClick={() => { setEditing(null); setText(''); }}>Cancel</button>}
        </form>
      )}
      {failed && !history && <p role="alert">{failed}</p>}

      <ol>
        {!history && comments.currentData && !notes && <li className="cv-empty">No comments yet. Be the first.</li>}
        {items.map(({ comment, event }) => {
          if (event) {
            const who = resolveMemberName(event.actorId, members);
            const what = event.action === 'created' ? 'created this'
              : event.action === 'status_changed' ? `moved this to ${status(event.toValue)}`
              : event.action === 'assigned' ? (event.toValue ? `assigned ${resolveMemberName(event.toValue, members)}` : 'removed the assignee')
              : 'updated this';
            return <li key={event.id} className="cv-event"><b>{who}</b> {what}, {formatRelativeTime(event.createdAt)}</li>;
          }
          const c = comment!;
          const who = resolveMemberName(c.authorId, members);
          const own = c.authorId === me;
          return (
            <li key={c.id} className={own ? 'cv-note own' : 'cv-note'}>
              <i aria-hidden="true">{who.slice(0, 1).toUpperCase()}</i>
              <div>
                <small><b>{who}</b> {formatRelativeTime(c.createdAt)}</small>
                <p>{c.body}</p>
              </div>
              {canWrite && (own || isLead) && (
                <span>
                  {own && <button type="button" aria-label="Edit comment" onClick={() => { setEditing(c.id); setText(c.body); box.current?.focus(); }}><PencilSimple size={14} /></button>}
                  <button type="button" aria-label="Delete comment" onClick={() => setDoomed(c.id)}><Trash size={14} /></button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {doomed && (
        <ConfirmDialog title="Delete comment?" text="This comment will be permanently deleted. This can’t be undone." action="Delete comment"
          onCancel={() => setDoomed(null)} onConfirm={() => destroy(doomed)} />
      )}
    </div>
  );
}
