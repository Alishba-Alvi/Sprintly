import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Bookmark, Bug, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsUp, ChevronUp, Equal, MoreHorizontal, Plus, Search, UserRound, X, Zap } from 'lucide-react';
import {
  useListIssuesQuery,
  useUpdateIssueMutation,
  useCreateIssueMutation,
  useListSprintsQuery,
  useCreateSprintMutation,
  useChangeSprintMutation,
  useTransitionIssueMutation,
  useGetProjectMembersQuery,
  type Issue,
} from '../app/api';
import type { RootState } from '../app/store';
import { ALLOWED_TRANSITIONS } from '../utils/issue-status';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { Logo } from '../components/Logo';
import './backlog.css';

const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
const PRIORITY_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
const STATUS_LABEL = { to_do: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' };
const LENGTHS = [1, 2, 3];
const TYPE_ICON = { task: Check, bug: Bug, story: Bookmark, epic: Zap };
const TYPE_LABEL = { task: 'Task', bug: 'Bug', story: 'Story', epic: 'Epic' };
const PRIORITY_ICON = { critical: ChevronsUp, high: ChevronUp, medium: Equal, low: ChevronDown };
const TYPES = ['task', 'bug', 'story', 'epic'] as const;

const day = (value: string) => new Date(`${value.slice(0, 10)}T00:00`);
const short = (value: string) => day(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
// Last day of a sprint that lasts `weeks` from `start`.
const endOf = (start: string, weeks: number) => {
  const d = day(start);
  d.setDate(d.getDate() + weeks * 7 - 1);
  return d.toLocaleDateString('en-CA');
};
// Local calendar date, `ahead` days from today, as YYYY-MM-DD.
const iso = (ahead: number) => {
  const d = new Date();
  d.setDate(d.getDate() + ahead);
  return d.toLocaleDateString('en-CA');
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const byPriority = (a: Issue, b: Issue) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.number - b.number;

// Moving a block glides it to its new place where the browser supports it.
function glide(update: () => void) {
  if (!('startViewTransition' in document) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return update();
  document.startViewTransition(() => flushSync(update));
}

// Edits a value in place. Uses the native popover, so Escape and outside clicks close it.
function Menu({ label, className, trigger, options }: {
  label: string;
  className: string;
  trigger: React.ReactNode;
  options: { key: string; node: React.ReactNode; selected: boolean; pick: () => void }[];
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" className={className} popoverTarget={id} aria-label={label} title={label}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const height = options.length * 36 + 12;
          const el = list.current!;
          el.style.top = `${box.bottom + height > window.innerHeight ? Math.max(8, box.top - height - 4) : box.bottom + 4}px`;
          el.style.left = `${Math.max(8, box.right - 190)}px`;
        }}>
        {trigger}
      </button>
      <div ref={list} id={id} popover="auto" className="bl-menu">
        {options.map((o) => (
          <button key={o.key} type="button" aria-pressed={o.selected} onClick={() => { list.current?.hidePopover(); if (!o.selected) o.pick(); }}>
            {o.node}{o.selected && <Check size={14} />}
          </button>
        ))}
      </div>
    </>
  );
}

// A month view that shades every day the sprint will cover.
function SprintCalendar({ start, weeks, onPick }: { start: string; weeks: number; onPick: (date: string) => void }) {
  const [month, setMonth] = useState(() => new Date(day(start).getFullYear(), day(start).getMonth(), 1));
  const local = (d: Date) => d.toLocaleDateString('en-CA');
  const end = endOf(start, weeks);
  // Six weeks, starting on the Monday on or before the 1st.
  const offset = (month.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, n) => new Date(month.getFullYear(), month.getMonth(), n + 1 - offset));
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  return (
    <div className="bl-cal" role="group" aria-label="Start date">
      <div className="bl-cal-head">
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={16} /></button>
        <strong aria-live="polite">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={16} /></button>
      </div>
      <div className="bl-cal-grid">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d} aria-hidden="true">{d}</span>)}
        {cells.map((d) => {
          const value = local(d);
          return (
            <button key={value} type="button"
              aria-label={d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
              aria-pressed={value === start}
              data-in={(value >= start && value <= end) || undefined}
              data-end={value === end || undefined}
              data-other={d.getMonth() !== month.getMonth() || undefined}
              data-today={value === iso(0) || undefined}
              onClick={() => onPick(value)}>
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function BacklogPage() {
  const { projectId = '' } = useParams();
  useDocumentTitle('Backlog');
  const { canWrite, isLead } = useProjectRole(projectId);
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const issues = useListIssuesQuery({ projectId, limit: 100 });
  const sprints = useListSprintsQuery(projectId);
  const members = useGetProjectMembersQuery(projectId);
  const [updateIssue] = useUpdateIssueMutation();
  const [transitionIssue] = useTransitionIssueMutation();
  const [createIssue, adding] = useCreateIssueMutation();
  const [createSprint, creating] = useCreateSprintMutation();
  const [changeSprint, changing] = useChangeSprintMutation();

  const [form, setForm] = useState<{ name: string; startDate: string; weeks: number } | null>(null);
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<Issue['type']>('task');
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const [priority, setPriority] = useState<Issue['priority'] | null>(null);
  const [closed, setClosed] = useState<string[]>([]);
  const [dragged, setDragged] = useState<Issue | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: { issue: Issue; from: string | null } } | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!landed) return;
    const timer = setTimeout(() => setLanded(null), 1500);
    return () => clearTimeout(timer);
  }, [landed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
      if (e.key === '/') { e.preventDefault(); search.current?.focus(); }
      if (e.key === 'c') { e.preventDefault(); setComposing(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const all = issues.data?.data ?? [];
  const open = (sprints.data ?? [])
    .filter((s) => s.status !== 'completed')
    .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || a.startDate.localeCompare(b.startDate));
  const hasActive = open.some((s) => s.status === 'active');
  const needle = query.trim().toLowerCase();
  const filtering = !!(needle || mine || priority);
  const matches = (i: Issue) =>
    (!mine || i.assigneeId === userId) && (!priority || i.priority === priority) && `${i.key} ${i.title}`.toLowerCase().includes(needle);

  const move = async (issue: Issue, to: string | null, undoable = true) => {
    const from = issue.sprintId ?? null;
    if (from === to || busy) return;
    setBusy(true);
    const result = await updateIssue({ projectId, issueId: issue.id, body: { sprintId: to } });
    setBusy(false);
    const failed = 'error' in result;
    const place = open.find((s) => s.id === to)?.name ?? 'Backlog';
    glide(() => {
      setLanded(failed ? null : issue.id);
      setToast({
        text: failed ? `Could not move ${issue.key}. Try again.` : `${issue.key} moved to ${place}`,
        undo: undoable && !failed ? { issue: { ...issue, sprintId: to }, from } : undefined,
      });
    });
  };
  const undo = () => {
    const step = toast?.undo;
    if (!step) return;
    setToast(null);
    void move(step.issue, step.from, false);
  };
  const setStatus = async (issue: Issue, status: Issue['status']) => {
    const result = await transitionIssue({ projectId, issueId: issue.id, status });
    if ('error' in result) setToast({ text: `Could not update ${issue.key}. Try again.` });
  };
  const edit = (issue: Issue, body: { priority?: string; assigneeId?: string | null }) =>
    void updateIssue({ projectId, issueId: issue.id, body });

  const zone = (to: string | null) => ({
    'data-over': (dragged && over === (to ?? '')) || undefined,
    onDragOver: (e: React.DragEvent) => {
      if (!dragged) return;
      e.preventDefault();
      setOver(to ?? '');
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(null);
      if (dragged) void move(dragged, to);
      setDragged(null);
    },
  });

  const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const typeMark = (t: Issue['type']) => {
    const Icon = TYPE_ICON[t];
    return <span className="bl-type" data-type={t} title={TYPE_LABEL[t]} role="img" aria-label={TYPE_LABEL[t]}><Icon size={11} strokeWidth={3} /></span>;
  };
  const priorityMark = (p: Issue['priority']) => {
    const Icon = PRIORITY_ICON[p];
    return <span className="bl-prio" data-p={p} title={`${PRIORITY_LABEL[p]} priority`} role="img" aria-label={`${PRIORITY_LABEL[p]} priority`}><Icon size={15} strokeWidth={2.75} /></span>;
  };

  const row = (issue: Issue) => {
    const owner = members.data?.find((m) => m.userId === issue.assigneeId)?.user.name;
    const moves = ALLOWED_TRANSITIONS[issue.status];
    return (
      <li
        key={issue.id}
        className={landed === issue.id ? 'bl-row landed' : 'bl-row'}
        data-done={issue.status === 'done' || undefined}
        style={{ viewTransitionName: `backlog-${issue.id}` } as React.CSSProperties}
        draggable={canWrite && !busy}
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', issue.key); setDragged(issue); }}
        onDragEnd={() => { setDragged(null); setOver(null); }}
      >
        {typeMark(issue.type)}
        <span className="bl-key">{issue.key}</span>
        <Link to={`/projects/${projectId}/issues/${issue.id}`} state={{ from: 'backlog' }} draggable={false}>{issue.title}</Link>
        {canWrite ? (
          <Menu className="bl-status" label={`Status of ${issue.key}: ${STATUS_LABEL[issue.status]}`}
            trigger={<span data-s={issue.status}>{STATUS_LABEL[issue.status]}<ChevronDown size={12} strokeWidth={2.5} /></span>}
            options={[issue.status, ...moves].map((st) => ({ key: st, selected: st === issue.status, pick: () => void setStatus(issue, st), node: <span className="bl-tag" data-s={st}>{STATUS_LABEL[st]}</span> }))} />
        ) : <span className="bl-status"><span data-s={issue.status}>{STATUS_LABEL[issue.status]}</span></span>}
        {canWrite ? (
          <Menu className="bl-icon" label={`Priority of ${issue.key}: ${PRIORITY_LABEL[issue.priority]}`} trigger={priorityMark(issue.priority)}
            options={PRIORITIES.map((p) => ({ key: p, selected: p === issue.priority, pick: () => edit(issue, { priority: p }), node: <>{priorityMark(p)}<span>{PRIORITY_LABEL[p]}</span></> }))} />
        ) : priorityMark(issue.priority)}
        {canWrite ? (
          <Menu className="bl-icon" label={`Assignee of ${issue.key}: ${owner ?? 'Unassigned'}`}
            trigger={<span className={owner ? 'bl-who' : 'bl-who none'}>{owner ? initials(owner) : <UserRound size={13} />}</span>}
            options={[
              { key: 'none', selected: !issue.assigneeId, pick: () => edit(issue, { assigneeId: null }), node: <span>Unassigned</span> },
              ...(members.data ?? []).map((m) => ({ key: m.userId, selected: m.userId === issue.assigneeId, pick: () => edit(issue, { assigneeId: m.userId }), node: <><span className="bl-who">{initials(m.user.name)}</span><span>{m.user.name}</span></> })),
            ]} />
        ) : <span className={owner ? 'bl-who' : 'bl-who none'} title={owner ?? 'Unassigned'}>{owner ? initials(owner) : <UserRound size={13} />}</span>}
        {canWrite && (open.length > 0 || issue.sprintId) && (
          <Menu className="bl-icon bl-dots" label={`Move ${issue.key}`} trigger={<MoreHorizontal size={16} />}
            options={[...open.map((s) => ({ id: s.id as string | null, name: s.name })), { id: null, name: 'Backlog' }]
              .filter((place) => place.id !== (issue.sprintId ?? null))
              .map((place) => ({ key: place.id ?? 'backlog', selected: false, pick: () => void move(issue, place.id), node: <span>Move to {place.name}</span> }))} />
        )}
      </li>
    );
  };

  const openForm = () => setForm({ name: `Sprint ${(sprints.data?.length ?? 0) + 1}`, startDate: iso(0), weeks: 2 });

  // One collapsible group of issues: each open sprint, then the backlog.
  const section = (id: string | null, name: string, items: Issue[], meta: React.ReactNode, actions: React.ReactNode, emptyText: string, footer?: React.ReactNode) => {
    const key = id ?? 'backlog';
    const isOpen = !closed.includes(key);
    const shown = items.filter(matches).sort(byPriority);
    const count = (st: Issue['status']) => items.filter((i) => i.status === st).length;
    return (
      <section key={key} className="bl-section" data-active={open.some((s) => s.id === id && s.status === 'active') || undefined} aria-label={name} {...zone(id)}>
        <header>
          <button type="button" className="bl-toggle" aria-expanded={isOpen} onClick={() => setClosed(isOpen ? [...closed, key] : closed.filter((k) => k !== key))}>
            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <h2>{name}</h2>
          </button>
          <p>{meta}<span>{plural(items.length, 'issue')}</span></p>
          {id && items.length > 0 && (
            <div className="bl-counts" role="img" aria-label={`${count('to_do')} to do, ${count('in_progress') + count('in_review')} in progress, ${count('done')} done`}>
              <b data-s="to_do" title="To do">{count('to_do')}</b>
              <b data-s="in_progress" title="In progress or review">{count('in_progress') + count('in_review')}</b>
              <b data-s="done" title="Done">{count('done')}</b>
            </div>
          )}
          {actions}
          {id && items.length > 0 && <span className="bl-progress" aria-hidden="true"><i style={{ width: `${(count('done') / items.length) * 100}%` }} /></span>}
        </header>
        {isOpen && (
          <div className="bl-box">
            {shown.length ? <ul>{shown.map(row)}</ul> : <p className="bl-empty">{filtering && items.length ? 'No issues match your filters.' : emptyText}</p>}
            {footer}
          </div>
        )}
      </section>
    );
  };

  const composer = canWrite && (composing ? (
    <form className="bl-compose" onSubmit={async (e) => {
      e.preventDefault();
      if (!title.trim()) return;
      const result = await createIssue({ projectId, body: { title: title.trim(), type, priority: 'medium' } });
      if (!('error' in result)) setTitle('');
    }}>
      <Menu className="bl-icon" label={`Issue type: ${TYPE_LABEL[type]}`} trigger={<>{typeMark(type)}<ChevronDown size={12} /></>}
        options={TYPES.map((t) => ({ key: t, selected: type === t, pick: () => setType(t), node: <>{typeMark(t)}<span>{TYPE_LABEL[t]}</span></> }))} />
      <input autoFocus aria-label="Issue title" placeholder="What needs to be done?" maxLength={200} value={title} readOnly={adding.isLoading}
        onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setComposing(false); }} />
      <button type="submit" className="bl-btn primary" disabled={!title.trim() || adding.isLoading}>Create</button>
      <button type="button" className="bl-icon" aria-label="Cancel" onClick={() => setComposing(false)}><X size={15} /></button>
    </form>
  ) : (
    <button type="button" className="bl-create" onClick={() => setComposing(true)}><Plus size={15} />Create issue</button>
  ));

  const sprintActions = (s: (typeof open)[number], items: Issue[]) => {
    if (!isLead) return null;
    if (s.status === 'planned') {
      return (
        <button type="button" className="bl-btn" disabled={changing.isLoading || hasActive || !items.length}
          title={hasActive ? 'Complete the active sprint first' : !items.length ? 'Add an issue first' : undefined}
          onClick={() => changeSprint({ projectId, sprintId: s.id, action: 'start' })}>
          Start sprint
        </button>
      );
    }
    const unfinished = items.filter((i) => i.status !== 'done').length;
    return (
      <button type="button" className="bl-btn primary" disabled={changing.isLoading} onBlur={() => setConfirming(null)}
        onClick={() => {
          if (confirming !== s.id) return setConfirming(s.id);
          setConfirming(null);
          void changeSprint({ projectId, sprintId: s.id, action: 'complete' });
        }}>
        {confirming !== s.id ? 'Complete sprint' : unfinished ? `Confirm: ${unfinished} return to backlog` : 'Confirm completion'}
      </button>
    );
  };

  // The sprint the team is working on now leads the page.
  const current = open.find((s) => s.status === 'active') ?? open[0];
  const LANES = [
    { key: 'todo', label: 'To do', has: ['to_do'], empty: 'Nothing waiting' },
    { key: 'doing', label: 'In progress', has: ['in_progress', 'in_review'], empty: 'Start something from To do' },
    { key: 'done', label: 'Done', has: ['done'], empty: 'Finished work lands here' },
  ];
  const NEXT: Partial<Record<Issue['status'], [Issue['status'], string]>> = {
    to_do: ['in_progress', 'Start'], in_progress: ['in_review', 'Send to review'], in_review: ['done', 'Mark done'],
  };

  const focus = (sprint: (typeof open)[number]) => {
    const items = all.filter((i) => i.sprintId === sprint.id);
    const done = items.filter((i) => i.status === 'done').length;
    const active = sprint.status === 'active';
    const gap = Math.round((day(active ? sprint.endDate : sprint.startDate).getTime() - day(iso(0)).getTime()) / 86400000);
    const [figure, words] = active
      ? gap < 0 ? [-gap, -gap === 1 ? 'day overdue' : 'days overdue'] : [gap, gap === 1 ? 'day left' : 'days left']
      : gap > 0 ? [gap, gap === 1 ? 'day to start' : 'days to start'] : [items.length, items.length === 1 ? 'issue ready' : 'issues ready'];
    return (
      <section className="bl-focus" data-late={(active && gap < 0) || undefined} aria-label={sprint.name} {...zone(sprint.id)}>
        <header>
          <strong key={figure}>{figure}</strong>
          <div>
            <h2>{words}</h2>
            <p>{sprint.name}, {short(sprint.startDate)} to {short(sprint.endDate)}. {done} of {items.length} done.</p>
          </div>
          {sprintActions(sprint, items)}
        </header>
        <div className="bl-steps" aria-hidden="true">
          {[...items].sort((a, b) => Number(b.status === 'done') - Number(a.status === 'done')).map((i) => <i key={i.id} data-s={i.status} />)}
        </div>
        <div className="bl-lanes">
          {LANES.map((lane) => {
            const cards = items.filter((i) => lane.has.includes(i.status) && matches(i)).sort(byPriority);
            return (
              <div key={lane.key} className="bl-lane" data-lane={lane.key}>
                <h3>{lane.label}<b key={cards.length}>{cards.length}</b></h3>
                {cards.map((issue) => {
                  const Priority = PRIORITY_ICON[issue.priority];
                  const next = NEXT[issue.status];
                  return (
                    <article key={issue.id} className={landed === issue.id ? 'bl-card landed' : 'bl-card'} draggable={canWrite && !busy}
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', issue.key); setDragged(issue); }}
                      onDragEnd={() => { setDragged(null); setOver(null); }}>
                      <div>
                        {typeMark(issue.type)}<small>{issue.key}</small>
                        <span className="bl-prio" data-p={issue.priority} title={`${PRIORITY_LABEL[issue.priority]} priority`}><Priority size={16} aria-label={`${PRIORITY_LABEL[issue.priority]} priority`} /></span>
                      </div>
                      <Link to={`/projects/${projectId}/issues/${issue.id}`} state={{ from: 'backlog' }} draggable={false}>{issue.title}</Link>
                      {canWrite && next && <button type="button" data-to={next[0]} onClick={() => void setStatus(issue, next[0])}>{next[1]}</button>}
                    </article>
                  );
                })}
                {!cards.length && <p>{filtering ? 'No matches' : lane.empty}</p>}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const people = (members.data ?? []).slice(0, 4);

  return (
    <div className="bl">
      <div className="bl-bar">
        <span className="bl-logo" aria-hidden="true"><Logo size={38} /></span>
        <h1>Backlog</h1>
        <label className="bl-search">
          <Search size={14} aria-hidden="true" />
          <input ref={search} type="search" aria-label="Search issues" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="bl-people" aria-hidden="true">
          {people.map((m) => <span key={m.userId} className="bl-who" title={m.user.name}>{initials(m.user.name)}</span>)}
        </div>
        <button type="button" className="bl-filter" aria-pressed={mine} onClick={() => setMine(!mine)}>Only my issues</button>
        <Menu className="bl-filter" label="Filter by priority"
          trigger={<>{priority ? PRIORITY_LABEL[priority] : 'Priority'}<ChevronDown size={13} /></>}
          options={[null, ...PRIORITIES].map((p) => ({ key: p ?? 'any', selected: priority === p, pick: () => setPriority(p), node: p ? <>{priorityMark(p)}<span>{PRIORITY_LABEL[p]}</span></> : <span>Any priority</span> }))} />
        {filtering && <button type="button" className="bl-clear" onClick={() => { setQuery(''); setMine(false); setPriority(null); }}>Clear</button>}
        {isLead && <button type="button" className="bl-btn new" onClick={openForm}><Plus size={15} />New sprint</button>}
      </div>

      {(issues.isError || sprints.isError) && <ErrorBanner message="Could not load the backlog." />}
      {adding.isError && <ErrorBanner message="Could not create the issue. Please try again." />}
      {changing.isError && <ErrorBanner message="That did not work. Please try again." />}

      <div className="bl-scroll">
        {issues.isLoading || sprints.isLoading ? (
          <div className="bl-skeleton" aria-label="Loading backlog" />
        ) : (
          <>
            {current && focus(current)}
            {open.filter((s) => s.id !== current?.id).map((s) => {
              const items = all.filter((i) => i.sprintId === s.id);
              return section(s.id, s.name, items,
                <>{s.status === 'active' && <em>Active</em>}<span>{short(s.startDate)} – {short(s.endDate)}</span></>,
                sprintActions(s, items), 'Drag issues from the backlog to plan this sprint.');
            })}
            {section(null, 'Backlog', all.filter((i) => !i.sprintId && i.status !== 'done'), null, null, 'Your backlog is empty.', composer)}
            {(issues.data?.total ?? 0) > 100 && <p className="bl-empty">Only the first 100 issues of the project are shown.</p>}
          </>
        )}
      </div>
      {form && (
        <dialog className="bl-dialog" aria-labelledby="bl-new" ref={(el) => { if (el && !el.open) el.showModal(); }} onCancel={() => setForm(null)}
          onClick={(e) => { if (e.target === e.currentTarget) setForm(null); }}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const result = await createSprint({ projectId, name: form.name.trim(), startDate: form.startDate, endDate: endOf(form.startDate, form.weeks) });
            if ('data' in result) setForm(null);
          }}>
            <header>
              <h2 id="bl-new">New sprint</h2>
              <button type="button" aria-label="Close" onClick={() => setForm(null)}><X size={18} /></button>
            </header>
            {creating.isError && <ErrorBanner message="Could not create the sprint. Please try again." />}
            <label>Name<input required autoFocus maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <div role="group" aria-label="Length" className="bl-length">
              {LENGTHS.map((w) => <button key={w} type="button" aria-pressed={form.weeks === w} onClick={() => setForm({ ...form, weeks: w })}>{plural(w, 'week')}</button>)}
            </div>
            <SprintCalendar start={form.startDate} weeks={form.weeks} onPick={(startDate) => setForm({ ...form, startDate })} />
            <button type="submit" className="bl-btn primary" disabled={creating.isLoading || !form.name.trim()}>
              Create sprint · {short(form.startDate)} to {short(endOf(form.startDate, form.weeks))}
            </button>
          </form>
        </dialog>
      )}
      <div aria-live="polite">
        {toast && (
          <div className="bl-toast">
            {toast.text}
            {toast.undo && <button type="button" onClick={undo}>Undo</button>}
          </div>
        )}
      </div>
    </div>
  );
}
