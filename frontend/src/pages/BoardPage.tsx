import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  api,
  useGetBoardQuery,
  useTransitionIssueMutation,
  useCreateIssueMutation,
  type Issue,
} from '../app/api';
import type { AppDispatch, RootState } from '../app/store';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { Bookmark, Bug, Plus, RefreshCw, Search, SquareCheck, UserRound, Zap } from 'lucide-react';
import { ArrowCounterClockwise, ArrowUUpLeft, CheckCircle, PaperPlaneTilt, Play } from '@phosphor-icons/react';
import './board.css';
import './polish.css';
import { PriorityMenu } from './BoardExtras';
import { ALLOWED_TRANSITIONS, STATUS_LABELS, type IssueStatus } from '../utils/issue-status';

interface DragState {
  id: string;
  from: IssueStatus;
}

const ACTION: Partial<Record<IssueStatus, string>> = { to_do: 'Start', in_progress: 'Send to review', in_review: 'Mark done' };
const BACK: Partial<Record<IssueStatus, IssueStatus>> = { in_progress: 'to_do', in_review: 'in_progress', done: 'in_progress' };
const TYPE_ICON = { bug: Bug, task: SquareCheck, epic: Zap, story: Bookmark } as Record<string, typeof Bug>;
const HINT = {
  to_do: 'Not started yet',
  in_progress: 'Being worked on',
  in_review: 'Waiting to be checked',
  done: 'Finished',
} as const;
// On a brand-new board, each empty column says how work gets there.
const HOW = {
  in_progress: ['Nothing in progress', 'Press Start on a task to move it here.'],
  in_review: ['Nothing to review', 'Send finished work here for a check.'],
  done: ['Nothing done yet', 'Tasks you mark done collect here.'],
} as const;
const STARTERS = [
  'Plan the first sprint', 'Invite the team', 'List what to build', 'Set up the repository',
  'Sketch the first screen', 'Agree on a deadline', 'Write the project goal', 'Set up the database',
  'Choose the colours and fonts', 'Draft the sign-up flow', 'Add a README', 'Decide how to test',
];
const GO_ICON = { to_do: Play, in_progress: PaperPlaneTilt, in_review: CheckCircle } as Partial<Record<IssueStatus, typeof Play>>;

// The dial fills as work moves forward: empty, half, three quarters, complete.
const WEDGE: Partial<Record<IssueStatus, string>> = {
  in_progress: 'M12 12V6a6 6 0 0 1 0 12Z',
  in_review: 'M12 12V6a6 6 0 1 1-6 6Z',
};

function StageDial({ status }: { status: IssueStatus }) {
  return (
    <span className="bd-dial" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="20" height="20">
        {status === 'done' ? (
          <>
            <circle cx="12" cy="12" r="10" fill="currentColor" />
            <path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray={status === 'to_do' ? '2.6 2.2' : undefined} />
            {WEDGE[status] && <path d={WEDGE[status]} fill="currentColor" />}
          </>
        )}
      </svg>
    </span>
  );
}

// How far along the workflow each status is.
const STAGE: Record<IssueStatus, number> = { to_do: 0, in_progress: 40, in_review: 75, done: 100 };

const NEXT: Partial<Record<IssueStatus, IssueStatus>> = { to_do: 'in_progress', in_progress: 'in_review', in_review: 'done' };
const BARS = { low: 1, medium: 2, high: 3, critical: 4 };

/** Three ideas, drawn at random each time a board is opened. */
function Starters({ onPick }: { onPick: (text: string) => void }) {
  const shuffle = () => [...STARTERS].sort(() => Math.random() - 0.5);
  const [order, setOrder] = useState(shuffle);
  return (
    <div className="bd-starters">
      <p>
        Ideas to start with
        <button type="button" onClick={() => setOrder((now) => [...now.slice(3), ...now.slice(0, 3)])}><RefreshCw size={12} />More ideas</button>
      </p>
      {order.slice(0, 3).map((text) => (
        <button key={text} type="button" className="bd-idea" onClick={() => onPick(text)}>
          <span>{text}</span><Plus size={15} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

function BoardCard({ projectId, issue, draggable, isDragging, landed, onDragStart, onDragEnd, onAdvance }: {
  projectId: string;
  issue: Issue;
  draggable: boolean;
  isDragging: boolean;
  landed: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onAdvance: (to: IssueStatus) => void;
}) {
  const next = NEXT[issue.status];
  const back = BACK[issue.status];
  const GoIcon = GO_ICON[issue.status] ?? Play;
  const BackIcon = issue.status === 'done' ? ArrowCounterClockwise : ArrowUUpLeft;
  const TypeIcon = TYPE_ICON[issue.type] ?? SquareCheck;
  return (
    <article id={`card-${issue.id}`} data-type={issue.type} className={['bd-card', isDragging && 'bd-dragging', landed && 'bd-landed'].filter(Boolean).join(' ')} draggable={draggable} onDragStart={onDragStart} onDragEnd={onDragEnd}
      style={{ viewTransitionName: `issue-${issue.id}` } as React.CSSProperties}>
      {landed && issue.status === 'done' && (
        <span className="bd-burst" aria-hidden="true">
          {Array.from({ length: 14 }, (_, n) => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}
        </span>
      )}
      <Link to={`/projects/${projectId}/issues/${issue.id}`} draggable={false}>{issue.title}</Link>
      <div className="bd-stage">
        <span>Stage<b>{STAGE[issue.status]}%</b></span>
        <i><i style={{ width: `${STAGE[issue.status]}%` }} /></i>
      </div>
      <div className="bd-meta">
        <span className="bd-type" data-t={issue.type}><TypeIcon size={13} />{issue.type}</span>
        <span className="bd-prio" data-p={issue.priority}>
          {[1, 2, 3, 4].map((n) => <i key={n} data-on={n <= BARS[issue.priority]} />)}
          <span>{issue.priority}</span>
        </span>
        <span className="bd-key">{issue.key}</span>
      </div>
      {draggable && (
        <div className="bd-moves">
          {back && (
            <button type="button" className="bd-back" aria-label={issue.status === 'done' ? 'Reopen' : 'Back'} title={`Move back to ${STATUS_LABELS[back]}`} onClick={() => onAdvance(back)}>
              <BackIcon size={15} /><span>{issue.status === 'done' ? 'Reopen' : 'Back'}</span>
            </button>
          )}
          {next && (
            <button type="button" className="bd-go" data-to={next} title={`Move to ${STATUS_LABELS[next]}`} onClick={() => onAdvance(next)}>
              <GoIcon size={15} weight="fill" />{ACTION[issue.status]}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function BoardPage() {
  useDocumentTitle('Board');

  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { canWrite, isReady } = useProjectRole(projectId);

  const { currentData: columns, isFetching, error } = useGetBoardQuery(projectId!, {
    skip: !projectId,
  });
  const [transitionIssue] = useTransitionIssueMutation();
  const [createIssue, { isLoading: isAdding }] = useCreateIssueMutation();
  const [title, setTitle] = useState('');
  const [toast, setToast] = useState<{ id: string; from: IssueStatus; to: IssueStatus } | null>(null);
  const [query, setQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [prio, setPrio] = useState('');
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const searchRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);

  // "/" searches, "n" starts a quick add.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const field = e.key === '/' ? searchRef.current : e.key === 'n' ? addRef.current : null;
      if (field) { e.preventDefault(); field.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [landed, setLanded] = useState<string | null>(null);
  useEffect(() => {
    if (!landed) return;
    const timer = setTimeout(() => setLanded(null), 1600);
    return () => clearTimeout(timer);
  }, [landed]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const [dragging, setDragging] = useState<DragState | null>(null);
  const [overStatus, setOverStatus] = useState<IssueStatus | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const canDropOn = (to: IssueStatus) =>
    !!dragging && dragging.from !== to && ALLOWED_TRANSITIONS[dragging.from].includes(to);

  const quickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;
    try {
      await createIssue({ projectId, body: { title: title.trim(), type: 'task', priority: 'medium' } }).unwrap();
      setTitle('');
      setMoveError(null);
    } catch {
      setMoveError('Could not add the issue. Please try again.');
    }
  };

  const move = async (id: string, from: IssueStatus, to: IssueStatus) => {
    if (!projectId) return;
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
    let patch!: { undo: () => void };
    const apply = () => flushSync(() => {
      setLanded(id);
      patch = dispatch(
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
    });
    const animate = 'startViewTransition' in document && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate) await document.startViewTransition(apply).updateCallbackDone;
    else apply();

    try {
      await transitionIssue({ projectId, issueId: id, status: to }).unwrap();
      setToast({ id, from, to });
    } catch {
      patch.undo();
      setLanded(null);
      setMoveError('Could not move the issue. Please try again.');
    }
  };

  const handleDrop = (to: IssueStatus) => {
    if (!dragging) return;
    void move(dragging.id, dragging.from, to);
  };

  // Finished work cannot go straight back to review, so it reopens to In Progress.
  const undoTo = toast && (ALLOWED_TRANSITIONS[toast.to].includes(toast.from) ? toast.from : ALLOWED_TRANSITIONS[toast.to][0]);
  const needle = query.trim().toLowerCase();
  const visible = (i: Issue) =>
    (!onlyMine || i.assigneeId === userId) && (!prio || i.priority === prio) && (!needle || `${i.key} ${i.title}`.toLowerCase().includes(needle));

  const totalIssues = columns?.reduce((sum, c) => sum + c.issues.length, 0) ?? 0;
  const showNewIssueButton = isReady && canWrite;

  return (
    <div className="bd-page">
      <header className="bd-head">
        {isReady && !canWrite && <p>View only</p>}
        {columns && (
          <div className="bd-tools">
            <label className="bd-search">
              <Search size={16} aria-hidden="true" />
              <input ref={searchRef} type="search" aria-label="Search the board" placeholder="Find an issue" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); } }} />
              {needle && <output>{columns?.flatMap((c) => c.issues).filter(visible).length} found</output>}
              <kbd>{query ? 'Esc' : '/'}</kbd>
            </label>
            <PriorityMenu value={prio} onChange={setPrio} counts={(columns?.flatMap((c) => c.issues) ?? []).reduce<Record<string, number>>((n, i) => ({ ...n, [i.priority]: (n[i.priority] ?? 0) + 1, '': (n[''] ?? 0) + 1 }), {})} />
            <button type="button" className="bd-mine" aria-pressed={onlyMine} onClick={() => setOnlyMine(!onlyMine)}>
              <i><UserRound size={15} /></i>My issues
              <b>{columns?.flatMap((c) => c.issues).filter((i) => i.assigneeId === userId).length ?? 0}</b>
            </button>
          </div>
        )}
        <div className="bd-end">
          {showNewIssueButton && (
            <Link to={`/projects/${projectId}/issues/new`}>
              <Button variant="primary"><span className="bd-new"><Plus size={17} strokeWidth={2.6} />New issue</span></Button>
            </Link>
          )}
        </div>
      </header>
      <div aria-live="polite">
        {toast && undoTo && (
          <div className="bd-toast" key={`${toast.id}-${toast.to}`}>
            {toast.to === 'done' && <><i /><i /><i /></>}
            <span>{toast.to === 'done' ? 'Done. Nice work!' : `Moved to ${STATUS_LABELS[toast.to]}`}</span>
            <button type="button" onClick={() => { setToast(null); void move(toast.id, toast.to, undoTo).then(() => setToast(null)); }}>
              {toast.to === 'done' ? 'Reopen' : 'Undo'}
            </button>
          </div>
        )}
      </div>

      <div className="bd-body">
        {moveError && (
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <ErrorBanner message={moveError} />
          </div>
        )}

        {isFetching && !columns && (
          <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>
            <div className="bd-grid" aria-label="Loading board">{[0, 1, 2, 3].map((n) => <div key={n} className="bd-skeleton" />)}</div>
          </div>
        )}

        {error && <ErrorBanner message="Failed to load the board. Try refreshing." />}

        {columns && (
          <div className="bd-grid">
            {columns.map((column) => {
              const hint = HINT[column.status];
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
                  data-status={column.status}
                  className={['bd-col', isOver && 'over', isValidTarget && 'target', dimmed && 'dim'].filter(Boolean).join(' ')}
                >
                  <div className="bd-colhead">
                    <StageDial status={column.status} />
                    <div>
                      <h2>
                        {STATUS_LABELS[column.status]}
                        <b key={column.issues.filter(visible).length}>{column.issues.filter(visible).length}</b>
                      </h2>
                      <p>{hint}</p>
                    </div>
                    <span className="bd-share" style={{ width: `${(column.issues.length / (totalIssues || 1)) * 100}%` }} />
                  </div>

                    {column.status === 'to_do' && showNewIssueButton && (
                      <form className="bd-add" onSubmit={quickAdd}>
                        <span className="bd-add-plus" aria-hidden="true" onClick={() => addRef.current?.focus()}>+</span>
                        <input ref={addRef} aria-label="Quick add issue" placeholder="Add a task" maxLength={200} value={title} disabled={isAdding} onChange={(e) => setTitle(e.target.value)} />

                      </form>
                    )}
                  <div className="bd-list">
                    {column.issues.filter(visible).map((issue) => (
                      <BoardCard
                        key={issue.id}
                        onAdvance={(to) => void move(issue.id, issue.status, to)}
                        projectId={projectId!}
                        issue={issue}
                        draggable={canWrite}
                        isDragging={dragging?.id === issue.id}
                        landed={landed === issue.id}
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

                    {!column.issues.some(visible) && (totalIssues > 0 || needle || onlyMine || prio || !showNewIssueButton ? (
                      <p className="bd-empty">
                        {isValidTarget ? 'Drop it here' : needle || onlyMine || prio ? 'No matches' : 'Nothing here yet'}
                      </p>
                    ) : column.status === 'to_do' ? (
                      // Fills the box above, so it can be edited before pressing Enter.
                      <Starters onPick={(text) => { setTitle(text); addRef.current?.focus(); }} />
                    ) : (
                      <div className="bd-slot"><strong>{HOW[column.status][0]}</strong><p>{HOW[column.status][1]}</p></div>
                    ))}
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
