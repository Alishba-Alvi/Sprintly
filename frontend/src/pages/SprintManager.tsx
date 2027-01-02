import { useRef, useState, type FormEvent } from 'react';
import { useGetMyProjectsQuery, useGetProjectMembersQuery, useListSprintsQuery, useManageSprintMutation, useUpdateProjectMutation, type Issue, type Sprint } from '../app/api';
import './sprintManager.css';

const today = () => new Date().toLocaleDateString('en-CA');
const message = (e: unknown) => {
  const m = (e as { data?: { message?: string | string[] } }).data?.message;
  return Array.isArray(m) ? m.join(', ') : m ?? 'Could not save. Please try again.';
};

export function SprintManager({ projectId, issues, canManage }: { projectId: string; issues: Issue[]; canManage: boolean }) {
  const { data: sprints = [] } = useListSprintsQuery(projectId);
  const project = useGetMyProjectsQuery().data?.find((p) => p.id === projectId);
  const [manage] = useManageSprintMutation();
  const [updateProject] = useUpdateProjectMutation();
  const [editing, setEditing] = useState('');
  const panel = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<'sprints' | 'project'>('sprints');
  const [error, setError] = useState('');

  const run = async (request: { unwrap: () => Promise<unknown> }) => {
    setError('');
    try { await request.unwrap(); setEditing(''); } catch (e) { setError(message(e)); }
  };
  const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

  const day = (d: string) => new Date(`${d}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const { data: members = [] } = useGetProjectMembersQuery(projectId);
  const points = (list: Issue[]) => list.reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
  const workload = (list: Issue[]) => [...new Set(list.map((i) => i.assigneeId))].map((id) => {
    const mine = list.filter((i) => i.assigneeId === id);
    const name = members.find((x) => x.userId === id)?.user.name ?? 'Unassigned';
    return `${name}: ${mine.length} ${mine.length === 1 ? 'task' : 'tasks'}, ${points(mine)} pts`;
  });

  const card = (s: Sprint) => {
    const list = issues.filter((i) => i.sprintId === s.id);
    const done = list.filter((i) => i.status === 'done').length;
    const left = list.length - done;
    const late = s.status !== 'completed' && s.endDate < today() ? left : 0;
    return (
      <li key={s.id} className="spm-card">
        {editing === s.id ? (
          <form className="spm-form" onSubmit={(e) => { const v = values(e); void run(manage({ projectId, sprintId: s.id, method: 'PATCH', body: v })); }}>
            <label>Name<input name="name" defaultValue={s.name} required maxLength={100} /></label>
            <label>Description<input name="description" defaultValue={s.description ?? ''} maxLength={500} /></label>
            <label>Start<input name="startDate" type="date" defaultValue={s.startDate} required /></label>
            <label>End<input name="endDate" type="date" defaultValue={s.endDate} required /></label>
            <button className="spm-main">Save</button>
            <button type="button" onClick={() => setEditing('')}>Cancel</button>
          </form>
        ) : (
          <>
            <div className="spm-info">
              <p><b>{s.name}</b><span className="spm-tag" data-s={s.status}>{s.status}</span></p>
              <small>{day(s.startDate)} to {day(s.endDate)}{s.description ? ` · ${s.description}` : ''}</small>
            </div>
            <div className="spm-count">
              {s.status === 'completed' ? <small>{done} completed · {points(list.filter((i) => i.status === 'done'))} pts</small> : (
                <>
                  <progress value={done} max={list.length || 1} aria-label={`${s.name} progress`} />
                  <small>{done} done · {left} left · {points(list)} pts{late > 0 && <em> · {late} overdue</em>}</small>
                </>
              )}
            </div>
            {s.status !== 'completed' && list.length > 0 && <small className="spm-load">{workload(list).join(' · ')}</small>}
            {canManage && (
              <div className="spm-actions">
                {s.status !== 'completed' && <button type="button" onClick={() => setEditing(s.id)}>Edit</button>}
                {s.status === 'planned' && <button type="button" className="spm-danger" onClick={() => { if (window.confirm(`Delete ${s.name}? Its tasks go back to the backlog.`)) void run(manage({ projectId, sprintId: s.id, method: 'DELETE' })); }}>Delete</button>}
                {s.status === 'completed' && <button type="button" onClick={() => void run(manage({ projectId, sprintId: s.id, method: 'POST', path: '/archive' }))}>Archive</button>}
              </div>
            )}
          </>
        )}
      </li>
    );
  };

  const shown = sprints.filter((s) => !s.isArchived);
  const open = shown.filter((s) => s.status !== 'completed').sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active'));
  const past = shown.filter((s) => s.status === 'completed');

  return (
    <>
      <button type="button" className="spm-open" onClick={() => panel.current?.showModal()}>Manage</button>
      <dialog ref={panel} className="spm" aria-label="Manage sprints and project" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="spm-box">
          <header>
            <nav>
              <button type="button" aria-pressed={tab === 'sprints'} onClick={() => setTab('sprints')}>Sprints</button>
              <button type="button" aria-pressed={tab === 'project'} onClick={() => setTab('project')}>Project</button>
            </nav>
            <button type="button" aria-label="Close" onClick={() => panel.current?.close()}>✕</button>
          </header>
          {error && <p role="alert" className="spm-error">{error}</p>}
          {tab === 'sprints' && (
            <>
              {open.length ? <ul>{open.map(card)}</ul> : <p className="spm-empty">No active or planned sprint.</p>}
              {past.length > 0 && <><h3>Completed · {past.length}</h3><ul>{past.map(card)}</ul></>}
            </>
          )}
      {tab === 'project' && project && (
          <form key={project.id} className="spm-form spm-project" onSubmit={(e) => { const v = values(e); void run(updateProject({ projectId, name: v.name.trim(), description: v.description, deadline: v.deadline || null })); }}>
            <label>Name<input name="name" defaultValue={project.name} required maxLength={100} disabled={!canManage} /></label>
            <label>Description<input name="description" defaultValue={project.description ?? ''} maxLength={1000} disabled={!canManage} /></label>
            <label>Deadline<input name="deadline" type="date" defaultValue={project.deadline ?? ''} disabled={!canManage} /></label>
            {canManage && <button className="spm-main">Save</button>}
          </form>
      )}
        </div>
      </dialog>
    </>
  );
}
