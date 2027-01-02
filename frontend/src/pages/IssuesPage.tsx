import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowRight, CircleCheckBig, CircleDashed, CirclePlay, ScanEye, ArrowUpDown, Shapes, Tag, Bug, ChevronDown, RotateCcw, Search, SearchX, SignalHigh, SignalLow, SignalMedium, TriangleAlert, UserRound, X } from 'lucide-react';
import { api, useGetBoardQuery, useGetLabelsQuery, useGetProjectMembersQuery, useListSprintsQuery, useTransitionIssueMutation, useUpdateIssueMutation, type Issue } from '../app/api';
import type { AppDispatch, RootState } from '../app/store';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Avatar } from '../components/ui/Avatar';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { ALLOWED_TRANSITIONS, STATUS_LABELS, transitionLabel, type IssueStatus } from '../utils/issue-status';
import { PriorityMenu } from './BoardExtras';
import { FilterMenu } from './FilterMenu';
import './board.css';
import './polish.css';
import './issues.css';

// Most urgent first: what is being worked on, then what is waiting.
const ORDER: IssueStatus[] = ['in_progress', 'in_review', 'to_do', 'done'];
const NEXT: Record<IssueStatus, IssueStatus> = { to_do: 'in_progress', in_progress: 'in_review', in_review: 'done', done: 'in_progress' };
const EMPTY: Record<IssueStatus, string> = {
  in_progress: 'Nothing in progress. Start a task from To Do.',
  in_review: 'Nothing waiting for review.',
  to_do: 'No tasks waiting.',
  done: 'Finished tasks collect here.',
};
const STATUS_ICON = { to_do: CircleDashed, in_progress: CirclePlay, in_review: ScanEye, done: CircleCheckBig };
const PRIO_ICON = { low: SignalLow, medium: SignalMedium, high: SignalHigh, critical: TriangleAlert };
const TABS = ['All', 'Mine', 'Bugs', 'Unassigned'] as const;
type Tab = (typeof TABS)[number];
const RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const SORTS: Record<string, [string, ((a: Issue, b: Issue) => number) | undefined]> = {
  '': ['Oldest first', undefined],
  priority: ['Priority', (a, b) => RANK[a.priority] - RANK[b.priority]],
  updated: ['Recently updated', (a, b) => b.updatedAt.localeCompare(a.updatedAt)],
  newest: ['Newest', (a, b) => b.createdAt.localeCompare(a.createdAt)],
  title: ['Title A–Z', (a, b) => a.title.localeCompare(b.title)],
};

function IssuesPage() {
  useDocumentTitle('Issues');

  const { projectId = '', issueId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const me = useSelector((s: RootState) => s.auth.user?.id);
  const { canWrite, isReady } = useProjectRole(projectId);
  // The board endpoint returns every issue, so counts and filters are never per page.
  const { currentData: columns, error } = useGetBoardQuery(projectId);
  const { data: members = [] } = useGetProjectMembersQuery(projectId);
  const sprint = useListSprintsQuery(projectId).data?.find((s) => s.status === 'active');
  const sprintId = sprint?.id;
  const [transition] = useTransitionIssueMutation();
  const [update] = useUpdateIssueMutation();

  const [tab, setTab] = useState<Tab>('All');
  const [query, setQuery] = useState('');
  const [prio, setPrio] = useState('');
  const [type, setType] = useState('');
  const [assignee, setAssignee] = useState('');
  const [label, setLabel] = useState('');
  const [sort, setSort] = useState('');
  const { data: labels = [] } = useGetLabelsQuery(projectId);
  const [showDone, setShowDone] = useState(false);
  const [landed, setLanded] = useState('');
  const [toast, setToast] = useState<{ id: string; from: IssueStatus; to: IssueStatus } | null>(null);
  const [failed, setFailed] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const canCreate = isReady && canWrite;

  // "/" searches, "n" creates.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n' && canCreate) { e.preventDefault(); navigate(`/projects/${projectId}/issues/new`); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canCreate, navigate, projectId]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const all = columns?.flatMap((c) => c.issues) ?? [];
  const inTab: Record<Tab, (i: Issue) => boolean> = {
    All: () => true,
    Mine: (i) => i.assigneeId === me,
    Bugs: (i) => i.type === 'bug',
    Unassigned: (i) => !i.assigneeId,
  };
  const needle = query.trim().toLowerCase();
  const refined = !!(type || assignee || label);
  const filtering = tab !== 'All' || !!prio || !!needle || refined;
  const clear = () => { setTab('All'); setPrio(''); setQuery(''); setType(''); setAssignee(''); setLabel(''); };
  const visible = all.filter((i) => inTab[tab](i) && (!prio || i.priority === prio) && (!needle || `${i.key} ${i.title} ${i.description ?? ''}`.toLowerCase().includes(needle))
    && (!type || i.type === type) && (!assignee || (assignee === 'none' ? !i.assigneeId : i.assigneeId === assignee))
    && (!label || !!i.labels?.some((l) => l.id === label)));
  if (SORTS[sort][1]) visible.sort(SORTS[sort][1]);

  // When no listed open issue is in the sprint, say it once above the list instead of on every row.
  const openList = visible.filter((i) => i.status !== 'done');
  const noneInSprint = !!sprintId && openList.length > 0 && openList.every((i) => i.sprintId !== sprintId);

  const move = async (issue: Issue, to: IssueStatus, undoable = true) => {
    const from = issue.status;
    setFailed('');
    setToast(null);
    let patch!: { undo: () => void };
    const apply = () => flushSync(() => {
      setLanded(issue.id);
      patch = dispatch(api.util.updateQueryData('getBoard', projectId, (draft) => {
        const source = draft.find((c) => c.status === from);
        const target = draft.find((c) => c.status === to);
        const at = source?.issues.findIndex((i) => i.id === issue.id) ?? -1;
        if (!source || !target || at < 0) return;
        const [moved] = source.issues.splice(at, 1);
        moved.status = to;
        target.issues.push(moved);
      }));
    });
    // The row glides to its new group.
    const animate = 'startViewTransition' in document && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate) await document.startViewTransition(apply).updateCallbackDone;
    else apply();
    try {
      await transition({ projectId, issueId: issue.id, status: to }).unwrap();
      if (undoable) setToast({ id: issue.id, from, to });
    } catch {
      patch.undo();
      setLanded('');
      setFailed('Could not move the issue. Please try again.');
    }
  };

  const assignToMe = async (id: string) => {
    setFailed('');
    try { await update({ projectId, issueId: id, body: { assigneeId: me } }).unwrap(); }
    catch { setFailed('Could not assign the issue. Please try again.'); }
  };

  const undo = () => {
    const issue = all.find((i) => i.id === toast?.id);
    if (!toast || !issue) return;
    // Finished work cannot go straight back to review, so it reopens to In Progress.
    void move(issue, ALLOWED_TRANSITIONS[toast.to].includes(toast.from) ? toast.from : ALLOWED_TRANSITIONS[toast.to][0], false);
  };

  const row = (issue: Issue) => {
    const owner = members.find((m) => m.userId === issue.assigneeId)?.user.name;
    const to = NEXT[issue.status];
    const Prio = PRIO_ICON[issue.priority as keyof typeof PRIO_ICON] ?? SignalMedium;
    return (
      <li key={issue.id} className="iss-row" data-on={issue.id === issueId || undefined} data-landed={issue.id === landed || undefined}
        style={{ viewTransitionName: `issue-${issue.id}` }}>
        <button type="button" className="iss-step" disabled={!canWrite} onClick={() => void move(issue, to)}
          aria-label={`${transitionLabel(issue.status, to)}: ${issue.title}`} title={transitionLabel(issue.status, to)}>
          {issue.status === 'done' ? <RotateCcw size={14} /> : <ArrowRight size={14} />}
        </button>
        <span className="iss-key">{issue.key}</span>
        <Link to={`/projects/${projectId}/issues/${issue.id}`} state={{ from: 'issues' }} replace={!!issueId}
          aria-current={issue.id === issueId ? 'true' : undefined}>{issue.title}</Link>
        {!noneInSprint && sprintId && issue.sprintId !== sprintId && issue.status !== 'done' && <span className="iss-type">Backlog</span>}
        {issue.type !== 'task' && <span className="iss-type" data-t={issue.type}>{issue.type === 'bug' && <Bug size={12} aria-hidden="true" />}{issue.type}</span>}
        <span className="iss-prio" data-p={issue.priority} title={`${issue.priority} priority`} role="img" aria-label={`${issue.priority} priority`}><Prio size={16} aria-hidden="true" />{issue.priority}</span>
        {issue.assigneeId ? (
          <span className="iss-face" title={owner}><Avatar name={owner ?? ''} size={24} /></span>
        ) : (
          <button type="button" className="iss-take" disabled={!canWrite || !me} onClick={() => void assignToMe(issue.id)}
            aria-label={`Assign ${issue.title} to me`} title="Assign to me">
            <UserRound size={13} />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="iss">
      <header className="iss-bar">
        <div className="iss-tabs" role="group" aria-label="Show">
          {TABS.map((t) => (
            <button key={t} type="button" aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}<b key={all.filter(inTab[t]).length}>{all.filter(inTab[t]).length}</b>
            </button>
          ))}
        </div>
        <div className="iss-tools">
          <label className="iss-search">
            <Search size={16} aria-hidden="true" />
            <input ref={searchRef} type="search" aria-label="Search issues" placeholder="Find an issue" value={query}
              onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); } }} />
            {query
              ? <button type="button" aria-label="Clear search" title="Clear (Esc)" onClick={() => { setQuery(''); searchRef.current?.focus(); }}><X size={14} /></button>
              : <kbd>/</kbd>}
          </label>
        </div>
      </header>

      <div className="iss-filters" role="group" aria-label="Filter and sort">
          <PriorityMenu value={prio} onChange={setPrio}
            counts={all.reduce<Record<string, number>>((n, i) => ({ ...n, [i.priority]: (n[i.priority] ?? 0) + 1 }), { '': all.length })} />
        <FilterMenu label="Type" icon={<Shapes size={15} />} value={type} onChange={setType}
          options={[['', 'All types'], ['task', 'Task'], ['bug', 'Bug'], ['story', 'Story'], ['epic', 'Epic']]} />
        <FilterMenu label="Assignee" icon={<UserRound size={15} />} value={assignee} onChange={setAssignee}
          options={[['', 'Anyone'], ['none', 'Unassigned'], ...members.map((m): [string, string] => [m.userId, m.user.name])]} />
        {labels.length > 0 && (
          <FilterMenu label="Label" icon={<Tag size={15} />} value={label} onChange={setLabel}
            options={[['', 'All labels'], ...labels.map((l): [string, string] => [l.id, l.name])]} />
        )}
        {filtering && <button type="button" onClick={clear}>Clear filters</button>}
        <FilterMenu label="Sort" icon={<ArrowUpDown size={15} />} value={sort} onChange={setSort}
          options={Object.entries(SORTS).map(([value, [name]]): [string, string] => [value, name])} />
      </div>

      {all.length > 0 && (() => {
        const done = all.filter((i) => i.status === 'done').length;
        return (
          <section className="iss-progress" aria-label="Progress">
            <p><strong>{Math.round((done / all.length) * 100)}%</strong><span>{done} of {all.length} done</span></p>
            <div aria-hidden="true">
              {(['done', 'in_review', 'in_progress', 'to_do'] as const).map((k) => <i key={k} data-status={k} style={{ flexGrow: all.filter((i) => i.status === k).length }} />)}
            </div>
            <ul>
              {(['done', 'in_review', 'in_progress', 'to_do'] as const).map((k) => <li key={k} data-status={k}>{STATUS_LABELS[k]} <b>{all.filter((i) => i.status === k).length}</b></li>)}
            </ul>
          </section>
        );
      })()}

      <div className="iss-body">
        {failed && <ErrorBanner message={failed} />}
        {error && <ErrorBanner message="Failed to load issues. Try refreshing." />}
        {!columns && !error && <div className="iss-skeleton" aria-label="Loading issues" />}

        {columns && filtering && visible.length === 0 && (
          <div className="iss-none">
            <span><SearchX size={22} aria-hidden="true" /></span>
            <h2>{needle ? `Nothing matches “${query.trim()}”` : prio ? `No ${prio} priority issues here` : 'Nothing in this view'}</h2>
            <p>{all.length} {all.length === 1 ? 'issue is' : 'issues are'} hidden by your filters.</p>
            <button type="button" onClick={clear}>Clear filters</button>
          </div>
        )}

        {noneInSprint && (
          <p className="iss-note">
            {openList.length === 1 ? 'This 1 open issue is' : `These ${openList.length} open issues are`} not in {sprint?.name}
          </p>
        )}

        {columns && !(filtering && visible.length === 0) && <div className="iss-list" key={`${tab}-${prio}-${type}-${assignee}-${label}-${sort}`}>{ORDER.map((status) => {
          const list = visible.filter((i) => i.status === status);
          if (filtering && !list.length) return null;
          // Done stays folded unless it is being searched or holds the open issue.
          const open = status !== 'done' || showDone || !!needle || refined || list.some((i) => i.id === issueId);
          const Icon = STATUS_ICON[status];
          return (
            <section key={status} className="iss-group" data-status={status}>
              <h2>
                <button type="button" disabled={status !== 'done'} aria-expanded={open} onClick={() => setShowDone(!showDone)}>
                  <span className="iss-ico"><Icon size={16} aria-hidden="true" /></span>{STATUS_LABELS[status]}<b key={list.length}>{list.length}</b>
                  {status === 'done' && <ChevronDown size={16} />}
                </button>
              </h2>
              {open && (list.length ? <ul>{list.map(row)}</ul> : <p>{EMPTY[status]}</p>)}
            </section>
          );
        })}</div>}
      </div>

      <div aria-live="polite">
        {toast && (
          <div className="bd-toast" key={`${toast.id}-${toast.to}`}>
            {toast.to === 'done' && <><i /><i /><i /></>}
            <span>{toast.to === 'done' ? 'Done. Nice work!' : `Moved to ${STATUS_LABELS[toast.to]}`}</span>
            <button type="button" onClick={undo}>{toast.to === 'done' ? 'Reopen' : 'Undo'}</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default IssuesPage;
