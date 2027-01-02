import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  useCreateIssueMutation,
  useListIssuesQuery,
  useGetLabelsQuery,
  useGetProjectMembersQuery,
} from '../app/api';
import { useProjectRole } from '../hooks/useProjectRole';
import { BookmarkSimple, Bug, CheckSquare, Lightning, X } from '@phosphor-icons/react';
import BoardPage from './BoardPage';
import { ConfirmDialog } from '../components/issues/ConfirmDialog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import '../components/createProjectModal.css';
import './createIssue.css';

// Each type has its own board pastel and a deeper partner for text.
const TYPES = [
  ['task', 'Task', CheckSquare, '#c9edf7', '#0b736f'],
  ['bug', 'Bug', Bug, '#fbdcf0', '#b02f5c'],
  ['story', 'Story', BookmarkSimple, '#fbe6cc', '#96580b'],
  ['epic', 'Epic', Lightning, '#dcd3fb', '#6443c4'],
] as const;
const PRIORITIES = [['low', '#c9edf7'], ['medium', '#fbe6cc'], ['high', '#fbdcf0'], ['critical', '#f6c9cf']] as const;

function CreateIssuePage() {
  useDocumentTitle('New issue');

  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  // Back to wherever the person came from; a typed URL lands on the board.
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const close = () => {
    if (title.trim() || description.trim()) setConfirmDiscard(true);
    else leave();
  };
  const leave = () => (location.key === 'default' ? navigate(`/projects/${projectId}/board`) : navigate(-1));

  const { canWrite, isReady } = useProjectRole(projectId);

  // Mirrors the backend's ProjectWriteGuard: a Viewer landing here
  // directly (typed URL, bookmark, back button) is redirected away
  // rather than shown a form they cannot submit.
  useEffect(() => {
    if (isReady && !canWrite) {
      navigate(`/projects/${projectId}/issues`, { replace: true });
    }
  }, [isReady, canWrite, projectId, navigate]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('task');
  const [priority, setPriority] = useState('medium');
  const [epicId, setEpicId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [labelIds, setLabelIds] = useState<string[]>([]);

  const [createIssue, { isLoading }] = useCreateIssueMutation();
  const [createErrorMessage, setCreateErrorMessage] = useState<string | null>(null);

  const {
    data: epicsResult,
    error: epicsError,
  } = useListIssuesQuery({
    projectId: projectId!,
    type: 'epic',
    limit: 100,
  });
  const { data: labels, error: labelsError } = useGetLabelsQuery(projectId!);

  const { data: members, error: membersError } = useGetProjectMembersQuery(projectId!);
  const epics = epicsResult?.data ?? [];

  const open = isReady && canWrite;
  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) {
      el.showModal();
      el.querySelector('input')?.focus();
    }
  }, [open]);

  const toggleLabel = (labelId: string) => {
    setLabelIds((prev) =>
      prev.includes(labelId) ? prev.filter((id) => id !== labelId) : [...prev, labelId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isLoading) return;
    setCreateErrorMessage(null);
    try {
      const result = await createIssue({
        projectId: projectId!,
        body: {
          title: title.trim(),
          description: description.trim() || undefined,
          type,
          priority,
          epicId: type !== 'epic' && epicId ? epicId : undefined,
          assigneeId: assigneeId || undefined,
          labelIds: labelIds.length > 0 ? labelIds : undefined,
        },
      }).unwrap();
      navigate(`/projects/${projectId}/issues/${result.id}`);
    } catch (err) {
      const fetchError = err as { data?: { message?: string | string[] } };
      const rawMessage = fetchError?.data?.message;
      const message = Array.isArray(rawMessage) ? rawMessage[0] : rawMessage;
      setCreateErrorMessage(message ?? 'Could not create issue. Check the fields above and try again.');
    }
  };

  const [, , TypeIcon, soft, tone] = TYPES.find(([id]) => id === type) ?? TYPES[0];
  const chip = (name: string, id: string, label: string, checked: boolean, pick: () => void, colour?: string) => (
    <label key={id} className="cim-chip" style={colour ? ({ '--chip': colour } as React.CSSProperties) : undefined}>
      <input type="radio" name={name} checked={checked} onChange={pick} />
      {label}
    </label>
  );

  return (
    <>
      <BoardPage />
      {open && (
        <dialog ref={dialog} className="cpm cim" aria-labelledby="cim-title" onCancel={(e) => { e.preventDefault(); close(); }}
          style={{ '--soft': soft, '--tone': tone } as React.CSSProperties}>
          <form onSubmit={handleSubmit}>
            <button type="button" className="cpm-close" aria-label="Close" onClick={close}><X size={18} /></button>
            <div className="cpm-body">
              <header className="cpm-head">
                <span key={type} className="cpm-icon" aria-hidden="true"><TypeIcon size={20} /></span>
                <h2 id="cim-title">New issue</h2>
              </header>

              <label className="cpm-field">
                <span>Title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="What needs doing?" autoComplete="off" required
                  aria-invalid={title !== '' && !title.trim()} aria-describedby="cim-title-hint" />
                <small id="cim-title-hint" className="cim-hint" data-bad={title !== '' && !title.trim() ? true : undefined}>
                  {title !== '' && !title.trim() ? 'A title can’t be only spaces.' : title.length > 150 ? `${title.length}/200` : ''}
                </small>
              </label>

              <label className="cpm-field">
                <span>Description <em>optional</em></span>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add any detail" />
              </label>

              <div className="cim-rows">
              <fieldset className="cim-group">
                <legend>Type</legend>
                {TYPES.map(([id, label, Icon, bg]) => (
                  <label key={id} className="cim-chip" style={{ '--chip': bg } as React.CSSProperties}>
                    <input type="radio" name="type" checked={type === id} onChange={() => setType(id)} />
                    <Icon size={15} aria-hidden="true" />{label}
                  </label>
                ))}
              </fieldset>

              <fieldset className="cim-group">
                <legend>Priority</legend>
                {PRIORITIES.map(([id, bg]) => chip('priority', id, id[0].toUpperCase() + id.slice(1), priority === id, () => setPriority(id), bg))}
              </fieldset>

              <fieldset className="cim-group cim-long">
                <legend>Assignee</legend>
                {chip('assignee', 'nobody', 'Unassigned', !assigneeId, () => setAssigneeId(''))}
                {members?.map((m) => chip('assignee', m.userId, m.user.name || m.user.email, assigneeId === m.userId, () => setAssigneeId(m.userId)))}
              </fieldset>
              {membersError && <p role="alert" className="cpm-error">Members didn’t load. You can assign someone later.</p>}


              {type !== 'epic' && epicsError && <p role="alert" className="cpm-error">Epics didn’t load. You can still create the issue without one.</p>}
              {epics.length > 0 && (
                <fieldset className="cim-group cim-long">
                  <legend>Epic</legend>
                  {type === 'epic' ? (
                    <span className="cim-note">An epic can’t sit inside another epic.</span>
                  ) : (
                    <>
                      {chip('epic', 'none', 'None', !epicId, () => setEpicId(''))}
                      {epics.map((epic) => chip('epic', epic.id, epic.title, epicId === epic.id, () => setEpicId(epic.id), '#dcd3fb'))}
                    </>
                  )}
                </fieldset>
              )}

              {labelsError && <p role="alert" className="cpm-error">Labels didn’t load.</p>}
              {!!labels?.length && (
                <fieldset className="cim-group cim-long">
                  <legend>Labels</legend>
                  {labels.map((label) => (
                    <label key={label.id} className="cim-chip">
                      <input type="checkbox" checked={labelIds.includes(label.id)} onChange={() => toggleLabel(label.id)} />
                      {label.name}
                    </label>
                  ))}
                </fieldset>
              )}
              </div>
              {createErrorMessage && <p role="alert" className="cpm-error">{createErrorMessage}</p>}
            </div>

            <footer className="cpm-foot">
              <span />
              <button type="button" className="cpm-cancel" onClick={close}>Cancel</button>
              <button type="submit" className="cpm-primary" disabled={!title.trim() || isLoading}>{isLoading ? 'Creating…' : 'Create'}</button>
            </footer>
          </form>
          {confirmDiscard && (
            <ConfirmDialog title="Discard this issue?" text="What you typed will be lost." action="Discard"
              cancelLabel="Keep editing" onConfirm={leave} onCancel={() => setConfirmDiscard(false)} />
          )}
        </dialog>
      )}
    </>
  );
}

export default CreateIssuePage;
