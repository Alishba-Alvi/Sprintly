import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import './members.css';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../app/store';
import {
  useGetProjectMembersQuery,
  useAddProjectMemberMutation,
  useRemoveProjectMemberMutation,
  useUpdateMemberRoleMutation,
  useLazySearchUserByEmailQuery,
  useGetMyProjectsQuery,
  useUpdateProjectMutation,
  useArchiveProjectMutation,
} from '../app/api';
import { Avatar } from '../components/ui/Avatar';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type Role = 'lead' | 'member' | 'viewer';
const ROLES: Role[] = ['lead', 'member', 'viewer'];
const ROLE_HELP: Record<Role, string> = {
  lead: 'Manages people and settings',
  member: 'Works on issues and sprints',
  viewer: 'Follows along, read only',
};

// A small popover menu: closes on outside click, Escape, or after a choice.
function Menu({ label, className, right, disabled, children, items }: {
  label: string; className: string; right?: boolean; disabled?: boolean; children: ReactNode;
  items: { key: string; content: ReactNode; checked?: boolean; onSelect: () => void }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div className="mb-pick" ref={ref}>
      <button type="button" className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        disabled={disabled} onClick={() => setOpen((o) => !o)}>
        {children}
      </button>
      {open && (
        <div className={right ? 'mb-menu right' : 'mb-menu'} role="menu">
          {items.map((i) => (
            <button key={i.key} type="button" role={i.checked === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={i.checked} onClick={() => { setOpen(false); i.onSelect(); }}>
              {i.content}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RolePicker({ value, onChange, disabled, label }: {
  value: Role; onChange: (r: Role) => void; disabled?: boolean; label: string;
}) {
  return (
    <div data-role={value}>
      <Menu label={label} className="mb-pill" disabled={disabled}
        items={ROLES.map((r) => ({
          key: r, checked: r === value, onSelect: () => r !== value && onChange(r),
          content: <>{r}<small>{ROLE_HELP[r]}</small></>,
        }))}>
        {value}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </Menu>
    </div>
  );
}

function Dialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return <dialog ref={ref} onClose={onClose}>{children}</dialog>;
}

function MembersPage() {
  useDocumentTitle('Members');

  const { projectId } = useParams<{ projectId: string }>();
  const currentUser = useSelector((state: RootState) => state.auth.user);

  const {
    data: members,
    isLoading: isMembersLoading,
    isError: isMembersError,
  } = useGetProjectMembersQuery(projectId!);

  const [addMember, { isLoading: isAdding, error: addError }] = useAddProjectMemberMutation();
  const [removeMember, { isLoading: isRemoving }] = useRemoveProjectMemberMutation();
  const [updateRole, { isLoading: isUpdatingRole }] = useUpdateMemberRoleMutation();
  const [searchUser, { data: foundUser, isFetching: isSearching, error: searchError }] =
    useLazySearchUserByEmailQuery();

  const {
    data: projects,
    isLoading: isProjectsLoading,
    isError: isProjectsError,
  } = useGetMyProjectsQuery();
  const project = projects?.find((p) => p.id === projectId);
  const navigate = useNavigate();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiveProject, { isLoading: isArchiving, error: archiveError }] =
    useArchiveProjectMutation();
  const [updateProject, { isLoading: isSavingProject, error: updateProjectError }] =
    useUpdateProjectMutation();

  // Permission state is only trustworthy once BOTH queries it depends on
  // have settled. Until then, `isLead` must not be treated as a real "no" —
  // it's "not yet known" — so every gated control below checks
  // `permissionsReady` first and renders a neutral placeholder otherwise.
  // This also fails closed: a query error leaves permissionsReady false,
  // so gated controls simply never appear rather than guessing.
  const permissionsReady = !isMembersLoading && !isProjectsLoading;
  const myMembership = members?.find((m) => m.userId === currentUser?.id);
  const isLead = permissionsReady && myMembership?.projectRole === 'lead';

  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  useEffect(() => {
    if (project && !isEditingProject) {
      setEditName(project.name);
      setEditDescription(project.description ?? '');
    }
  }, [project, isEditingProject]);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'lead' | 'member' | 'viewer'>('member');
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);
  const [roleUpdateError, setRoleUpdateError] = useState<string | null>(null);
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    searchUser(email);
  };

  const handleAdd = async () => {
    if (!foundUser) return;
    try {
      await addMember({ projectId: projectId!, userId: foundUser.id, projectRole: role }).unwrap();
      setEmail('');
    } catch (err) {
      // handled by addError
    }
  };

  const handleRemove = async (targetUserId: string) => {
    setRemoveError(null);
    setRemovingUserId(targetUserId);
    try {
      await removeMember({ projectId: projectId!, userId: targetUserId }).unwrap();
    } catch (err) {
      const fetchError = err as { data?: { message?: string } };
      setRemoveError(
        fetchError?.data?.message ??
          'Could not remove this member — you may not have permission, or they may be the last Lead.',
      );
    } finally {
      setRemovingUserId(null);
    }
  };

  const handleRoleChange = async (targetUserId: string, newRole: string) => {
    setRoleUpdateError(null);
    setUpdatingRoleUserId(targetUserId);
    try {
      await updateRole({
        projectId: projectId!,
        userId: targetUserId,
        projectRole: newRole as 'lead' | 'member' | 'viewer',
      }).unwrap();
    } catch (err) {
      const fetchError = err as { data?: { message?: string } };
      setRoleUpdateError(fetchError?.data?.message ?? 'Could not update role.');
    } finally {
      setUpdatingRoleUserId(null);
    }
  };

  const handleSaveProject = async () => {
    try {
      await updateProject({
        projectId: projectId!,
        name: editName,
        description: editDescription,
      }).unwrap();
      setIsEditingProject(false);
    } catch (err) {
      // surfaced via updateProjectError
    }
  };

  const handleCancelEdit = () => {
    if (project) {
      setEditName(project.name);
      setEditDescription(project.description ?? '');
    }
    setIsEditingProject(false);
  };

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Role | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<{ userId: string; name: string } | null>(null);

  const all = members ?? [];
  const shown = all
    .filter(
      (m) =>
        (!filter || m.projectRole === filter) &&
        `${m.user.name} ${m.user.email}`.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((x, y) => x.user.name.localeCompare(y.user.name));
  const message = (err: unknown, fallback: string) =>
    (err as { data?: { message?: string } })?.data?.message ?? fallback;

  const handleArchive = async () => {
    try {
      await archiveProject(projectId!).unwrap();
      navigate('/dashboard');
    } catch {
      // shown through archiveError
    }
  };

  return (
    <div className="mb">

      <header className="mb-head">
        <div>
          <h1>Members</h1>
          <p className="mb-muted">Manage who works on {project?.name ?? 'this project'}</p>
        </div>
        <div className="mb-tools">
          <input type="search" aria-label="Search members" placeholder="Search people"
            value={query} onChange={(e) => setQuery(e.target.value)} />
          {isLead && (
            <button type="button" className="mb-btn main" onClick={() => setInviting(true)}>+ Add member</button>
          )}
        {isLead && project && (
          <Menu label="Project options" className="mb-btn" right
            items={[
              { key: 'edit', content: 'Edit project details', onSelect: () => setIsEditingProject(true) },
              { key: 'archive', content: <span style={{ color: '#a3233f' }}>Archive project…</span>, onSelect: () => setConfirmArchive(true) },
            ]}>
            ⋯
          </Menu>
        )}
        </div>
      </header>

      {isProjectsError && <ErrorBanner message="Failed to load project details (you may not have access to this project)." />}
      {isMembersError && <ErrorBanner message="Failed to load members (you may not have access to this project)." />}
      {removeError && <ErrorBanner message={removeError} />}
      {roleUpdateError && <ErrorBanner message={roleUpdateError} />}

      <div className="mb-tabs" role="group" aria-label="Filter by role">
        <i className="mb-slide" aria-hidden="true" style={{ translate: `${[null, ...ROLES].indexOf(filter) * 100}% 0` }} />
        {[null, ...ROLES].map((r) => (
          <button key={r ?? 'all'} type="button" data-role={r ?? undefined} aria-pressed={filter === r} onClick={() => setFilter(r)}>
            {r ? `${r}s` : 'All'}
            <span>{r ? all.filter((m) => m.projectRole === r).length : all.length}</span>
          </button>
        ))}
      </div>

      <div className="mb-split">
      <div className="mb-table" role="table" aria-label="Project members">
        <div className="mb-row mb-th" role="row">
          <span role="columnheader">Name</span>
          <span role="columnheader">Role</span>
          <span role="columnheader" aria-label="Actions" />
        </div>
        {isMembersLoading && [0, 1, 2].map((i) => <div key={i} className="mb-skel" />)}
        {shown.map((m, i) => (
          <div key={m.id} className="mb-row" role="row" data-role={m.projectRole} style={{ animationDelay: `${i * 40}ms` }}>
            <div className="mb-person" role="cell">
              <Avatar name={m.user.name} size={34} />
              <div className="mb-who">
                <b>{m.user.name}{m.userId === currentUser?.id && <em>You</em>}</b>
                <span className="mb-muted">{m.user.email}</span>
              </div>
            </div>
            <div role="cell">
              {isLead ? (
                <RolePicker label={`Role for ${m.user.name}`} value={m.projectRole}
                  disabled={isUpdatingRole && updatingRoleUserId === m.userId}
                  onChange={(r) => handleRoleChange(m.userId, r)} />
              ) : (
                <span className="mb-pill" style={{ cursor: 'default' }}>{m.projectRole}</span>
              )}
            </div>
            <div role="cell">
              {isLead && (
                <button type="button" className="mb-link" disabled={isRemoving && removingUserId === m.userId}
                  onClick={() => setRemoving({ userId: m.userId, name: m.user.name })}>
                  {isRemoving && removingUserId === m.userId ? 'Removing…' : 'Remove'}
                </button>
              )}
            </div>
          </div>
        ))}
        {members && shown.length === 0 && (
          <p className="mb-empty">{query ? 'No one matches that search.' : 'No one has this role yet.'}</p>
        )}
        {isLead && (
          <button type="button" className="mb-addrow" onClick={() => setInviting(true)}>
            <span className="mb-seats" aria-hidden="true">
              <Avatar name={currentUser?.name ?? ''} size={40} />
              <i>+</i>
            </span>
            <span className="mb-text">
              <b>{all.length === 1 ? 'It’s just you so far' : 'Someone missing?'}</b>
              <small>Add a teammate and start sharing the work.</small>
            </span>
            <em>Add teammate <span aria-hidden="true">→</span></em>
          </button>
        )}
      </div>

      <aside className="mb-mix">
        <h2>Team mix</h2>
        <div className="mb-bar" aria-hidden="true">
          {ROLES.map((r) => (
            <i key={r} data-role={r} style={{ flexGrow: all.filter((m) => m.projectRole === r).length }} />
          ))}
        </div>
        <ul>
          {ROLES.map((r) => (
            <li key={r} data-role={r}>
              <b>{r}s</b>
              <span>{all.filter((m) => m.projectRole === r).length}</span>
              <p>{ROLE_HELP[r]}</p>
            </li>
          ))}
        </ul>
      </aside>
      </div>

      {inviting && (
        <Dialog onClose={() => { setInviting(false); setEmail(''); }}>
          <div className="mb-form">
            <h2>Add a member</h2>
            <p className="mb-muted">Find a teammate by their account email.</p>
            <form className="mb-form" onSubmit={handleSearch}>
              <input type="email" required aria-label="Teammate email" placeholder="teammate@example.com"
                value={email} onChange={(e) => setEmail(e.target.value)} />
              <button type="submit" className="mb-btn main" disabled={isSearching}>
                {isSearching ? 'Searching…' : 'Find teammate'}
              </button>
            </form>
            {searchError && <ErrorBanner message="No user found with that email." />}
            {foundUser && email && (
              <div className="mb-found">
                <b>{foundUser.name}</b>
                <span className="mb-muted">{foundUser.email}</span>
                <div className="mb-foot">
                  <RolePicker label="Role for new member" value={role} onChange={setRole} />
                  <button type="button" className="mb-btn main" onClick={handleAdd} disabled={isAdding}>
                    {isAdding ? 'Adding…' : 'Add'}
                  </button>
                </div>
              </div>
            )}
            {addError && <ErrorBanner message="Could not add member — they may already be in this project." />}
            <div className="mb-actions">
              <button type="button" className="mb-btn" onClick={() => { setInviting(false); setEmail(''); }}>Close</button>
            </div>
          </div>
        </Dialog>
      )}

      {isEditingProject && (
        <Dialog onClose={handleCancelEdit}>
          <form className="mb-form" onSubmit={(e) => { e.preventDefault(); handleSaveProject(); }}>
            <h2>Edit project details</h2>
            <label>Name<input required value={editName} onChange={(e) => setEditName(e.target.value)} /></label>
            <label>Description<input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} /></label>
            {updateProjectError && <ErrorBanner message={message(updateProjectError, 'Could not update project.')} />}
            <div className="mb-actions">
              <button type="button" className="mb-btn" onClick={handleCancelEdit}>Cancel</button>
              <button type="submit" className="mb-btn main" disabled={isSavingProject}>{isSavingProject ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </Dialog>
      )}

      {confirmArchive && (
        <Dialog onClose={() => setConfirmArchive(false)}>
          <div className="mb-form">
            <h2>Archive {project?.name}?</h2>
            <p className="mb-muted">The project becomes read-only and leaves your project list. The app has no way to undo this yet.</p>
            {archiveError && <ErrorBanner message="Could not archive the project. Try again." />}
            <div className="mb-actions">
              <button type="button" className="mb-btn" autoFocus onClick={() => setConfirmArchive(false)}>Cancel</button>
              <button type="button" className="mb-btn danger" disabled={isArchiving} onClick={handleArchive}>Archive project</button>
            </div>
          </div>
        </Dialog>
      )}

      {removing && (
        <Dialog onClose={() => setRemoving(null)}>
          <div className="mb-form">
            <h2>Remove {removing.name}?</h2>
            <p className="mb-muted">They will lose access to this project.</p>
            <div className="mb-actions">
              <button type="button" className="mb-btn" autoFocus onClick={() => setRemoving(null)}>Cancel</button>
              <button type="button" className="mb-btn danger"
                onClick={() => { handleRemove(removing.userId); setRemoving(null); }}>Remove</button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default MembersPage;
