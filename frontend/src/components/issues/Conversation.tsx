import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { ChatCircleDots, PaperPlaneRight, PencilSimple, Trash } from '@phosphor-icons/react';
import { useCreateCommentMutation, useDeleteCommentMutation, useGetProjectMembersQuery, useListActivityQuery, useListCommentsQuery, useUpdateCommentMutation } from '../../app/api';
import type { RootState } from '../../app/store';
import { formatRelativeTime, resolveMemberName } from '../../utils/issue-activity';
import { STATUS_LABELS } from '../../utils/issue-status';

const QUICK = ['On it', 'Looks good', 'Blocked: ', 'Can you check this?'];
const status = (raw: string | null) => (STATUS_LABELS as Record<string, string>)[raw ?? ''] ?? raw;

/** Comments and history in one stream, oldest first, with the reply box pinned underneath. */
export function Conversation({ projectId, issueId, canWrite, isLead }: { projectId: string; issueId: string; canWrite: boolean; isLead: boolean }) {
  const me = useSelector((s: RootState) => s.auth.user?.id);
  const { data: members } = useGetProjectMembersQuery(projectId);
  const comments = useListCommentsQuery({ projectId, issueId, page: 1, limit: 100 });
  const activity = useListActivityQuery({ projectId, issueId, page: 1, limit: 20 });
  const [create, creating] = useCreateCommentMutation();
  const [update] = useUpdateCommentMutation();
  const [remove] = useDeleteCommentMutation();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [history, setHistory] = useState(false);
  const feed = useRef<HTMLOListElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const events = activity.currentData?.data.length ?? 0;
  const notes = comments.currentData?.data.length ?? 0;
  const items = [
    ...(comments.currentData?.data ?? []).map((c) => ({ at: c.createdAt, comment: c, event: null })),
    ...(history ? activity.currentData?.data ?? [] : []).map((a) => ({ at: a.createdAt, comment: null, event: a })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' });
  }, [items.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || creating.isLoading) return;
    setFailed(false);
    try {
      if (editing) await update({ projectId, issueId, commentId: editing, body }).unwrap();
      else await create({ projectId, issueId, body }).unwrap();
      setText('');
      setEditing(null);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="cv">
      <header>
        <h2>Conversation</h2>
        {events > 0 && <button type="button" aria-pressed={history} onClick={() => setHistory(!history)}>{history ? 'Hide history' : `History (${events})`}</button>}
      </header>
      <ol ref={feed}>
        {!history && comments.currentData && !notes && <li className="cv-empty"><ChatCircleDots size={34} weight="duotone" />Start the conversation</li>}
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
                  <button type="button" aria-label="Delete comment" onClick={() => remove({ projectId, issueId, commentId: c.id })}><Trash size={14} /></button>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {canWrite && (
        <form onSubmit={send}>
          <div className="cv-quick">
            {editing
              ? <button type="button" onClick={() => { setEditing(null); setText(''); }}>Cancel editing</button>
              : QUICK.map((q) => <button key={q} type="button" onClick={() => { setText(q); box.current?.focus(); }}>{q.replace(': ', '')}</button>)}
          </div>
          <div className="cv-box">
            <textarea ref={box} rows={1} aria-label="Comment" placeholder="Say something…" value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
            <button type="submit" aria-label="Send" disabled={!text.trim() || creating.isLoading}><PaperPlaneRight size={17} weight="fill" /></button>
          </div>
          {failed && <p role="alert">Could not send. Try again.</p>}
        </form>
      )}
    </div>
  );
}
