import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '../app/store';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus, SignalHigh, SignalLow, SignalMedium, TriangleAlert, X } from 'lucide-react';
import {
  api,
  useListIssuesQuery,
  useUpdateIssueMutation,
  useCreateIssueMutation,
  useListSprintsQuery,
  useCreateSprintMutation,
  useChangeSprintMutation,
  useGetProjectMembersQuery,
  type Issue,
} from '../app/api';
import { useProjectRole } from '../hooks/useProjectRole';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { BookmarkSimple, Bug, FileText, Lightning } from '@phosphor-icons/react';
import workArt from '../assets/illustrations/work-time.svg';
import './backlog.css';

const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
const PRIORITY_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
const STATUS_LABEL = { to_do: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' };
const PRIORITY_ICON = { low: SignalLow, medium: SignalMedium, high: SignalHigh, critical: TriangleAlert };
const LENGTHS = [1, 2, 3];
const TYPE_LABEL = { task: 'Task', bug: 'Bug', story: 'Story', epic: 'Epic' };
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
  const [isOpen, setOpen] = useState(false);
  // The menu is fixed to the screen, so close it when the page scrolls under it.
  useEffect(() => {
    if (!isOpen) return;
    const close = (e: Event) => { if (!list.current?.contains(e.target as Node)) list.current?.hidePopover(); };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [isOpen]);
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
      <div ref={list} id={id} popover="auto" className="bl-menu" onToggle={(e) => setOpen(e.newState === 'open')}>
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

// One arc for each issue, so every finished task lights up a piece of the ring.
function SprintRing({ done, total }: { done: number; total: number }) {
  const full = total > 0 && done === total;
  // Past 24 issues the pieces get too small, so the ring becomes one smooth arc.
  const pieces = total > 1 && total <= 24 ? total : 1;
  const size = 100 / pieces;
  const gap = pieces > 1 ? Math.min(5, size * 0.45) : 0;
  const share = total ? done / total : 0;
  const arc = (from: number, length: number) => ({ strokeDasharray: `${length} ${100 - length}`, strokeDashoffset: -from });
  const toGo = total - done;
  return (
    <div className="bl-goal" data-full={full || undefined}>
      <div className="bl-ring" role="img" aria-label={`${done} of ${total} issues done`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <g transform="rotate(-90 60 60)">
            {Array.from({ length: pieces }, (_, n) => (
              <circle key={n} className="track" cx="60" cy="60" r="50" pathLength="100" style={arc(n * size + gap / 2, size - gap)} />
            ))}
            {pieces > 1
              ? Array.from({ length: done }, (_, n) => (
                <circle key={n} className="fill" cx="60" cy="60" r="50" pathLength="100" style={{ ...arc(n * size + gap / 2, size - gap), animationDelay: `${n * 70}ms` }} />
              ))
              : share > 0 && <circle className="fill" cx="60" cy="60" r="50" pathLength="100" style={arc(0, share * 100)} />}
          </g>
        </svg>
        <div className="bl-ring-text" aria-hidden="true">
          {full ? <Check size={46} strokeWidth={2.4} /> : <strong>{Math.round(share * 100)}%</strong>}
          <span>{done} of {total} done</span>
        </div>
        {full && <div className="bl-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, n) => <i key={n} style={{ rotate: `${n * 30}deg` }} />)}</div>}
      </div>
      <p>{!total ? 'Add issues to start filling the ring' : full ? 'Ring closed. Ready to complete.' : toGo === 1 ? 'Just 1 more to close the ring' : `${toGo} more to close the ring`}</p>
    </div>
  );
}

const TYPE_MARK = { task: FileText, bug: Bug, story: BookmarkSimple, epic: Lightning };

export default function BacklogPage() {
  const { projectId = '' } = useParams();
  useDocumentTitle('Sprint planning');
  const { canWrite, isLead } = useProjectRole(projectId);
  const issues = useListIssuesQuery({ projectId, limit: 100 });
  const sprints = useListSprintsQuery(projectId);
  const members = useGetProjectMembersQuery(projectId);
  const [updateIssue] = useUpdateIssueMutation();
  const dispatch = useDispatch<AppDispatch>();
  const [createIssue, adding] = useCreateIssueMutation();
  const [createSprint, creating] = useCreateSprintMutation();
  const [changeSprint, changing] = useChangeSprintMutation();

  const [form, setForm] = useState<{ name: string; startDate: string; weeks: number } | null>(null);
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<Issue['type']>('task');
  const [picked, setPicked] = useState<string | null>(null);
  const [dragged, setDragged] = useState<Issue | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: { issue: Issue; from: string | null } } | null>(null);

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
      if (!canWrite || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
      if (e.key === 'c') { e.preventDefault(); setComposing(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canWrite]);

  const all = issues.data?.data ?? [];
  const open = (sprints.data ?? [])
    .filter((s) => s.status !== 'completed')
    .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || a.startDate.localeCompare(b.startDate));

  const move = async (issue: Issue, to: string | null, undoable = true) => {
    const from = issue.sprintId ?? null;
    if (from === to || busy) return;
    setBusy(true);
    const place = open.find((s) => s.id === to)?.name ?? 'Backlog';
    // Move the card straight away, then save. It goes back only if saving fails.
    let patch: { undo: () => void } | undefined;
    glide(() => {
      patch = dispatch(api.util.updateQueryData('listIssues', { projectId, limit: 100 }, (draft) => {
        const found = draft.data.find((i) => i.id === issue.id);
        if (found) found.sprintId = to;
      }));
      setLanded(issue.id);
    });
    const result = await updateIssue({ projectId, issueId: issue.id, body: { sprintId: to } });
    setBusy(false);
    if ('error' in result) {
      glide(() => { patch?.undo(); setLanded(null); });
      setToast({ text: `Could not move ${issue.key}. Try again.` });
      return;
    }
    setToast({ text: `${issue.key} moved to ${place}`, undo: undoable ? { issue: { ...issue, sprintId: to }, from } : undefined });
  };
  const undo = () => {
    const step = toast?.undo;
    if (!step) return;
    setToast(null);
    void move(step.issue, step.from, false);
  };
  const assign = async (issue: Issue, assigneeId: string | null) => {
    const result = await updateIssue({ projectId, issueId: issue.id, body: { assigneeId } });
    if ('error' in result) setToast({ text: `Could not assign ${issue.key}. Try again.` });
  };

  const zone = (to: string | null) => ({
    // Light up only places the dragged issue can actually move to.
    'data-over': (dragged && over === (to ?? '') && (dragged.sprintId ?? null) !== to) || undefined,
    'data-hint': to ? 'Drop to add to sprint' : 'Drop to move to backlog',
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

  const initials = (name: string) => name.slice(0, 2).toUpperCase();
  const typeMark = (t: Issue['type']) => {
    const Icon = TYPE_MARK[t];
    return (
      <span className="bl-type" data-type={t} title={TYPE_LABEL[t]} role="img" aria-label={TYPE_LABEL[t]}>
        <Icon size={18} weight="regular" aria-hidden="true" />
      </span>
    );
  };
  const person = (issue: Issue) => {
    const owner = members.data?.find((m) => m.userId === issue.assigneeId)?.user.name;
    const face = <span className={owner ? 'bl-who' : 'bl-who none'} title={owner ?? 'Unassigned'}>{owner ? initials(owner) : <Plus size={14} />}</span>;
    if (!canWrite) return face;
    return (
      <Menu className="bl-face" label={`Assignee of ${issue.key}: ${owner ?? 'Unassigned'}`} trigger={face}
        options={[
          { key: 'none', selected: !issue.assigneeId, pick: () => void assign(issue, null), node: <span>Unassigned</span> },
          ...(members.data ?? []).map((m) => ({ key: m.userId, selected: m.userId === issue.assigneeId, pick: () => void assign(issue, m.userId), node: <span>{m.user.name}</span> })),
        ]} />
    );
  };

  const drag = (issue: Issue) => ({
    draggable: canWrite && !busy,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData('text/plain', issue.key);
      e.dataTransfer.effectAllowed = 'move';
      // Carry a solid, lifted copy of the row instead of the browser's faint preview.
      const row = e.currentTarget as HTMLElement;
      const box = row.getBoundingClientRect();
      const ghost = row.cloneNode(true) as HTMLElement;
      ghost.classList.add('bl-ghost');
      ghost.style.viewTransitionName = 'none';
      ghost.style.width = `${box.width}px`;
      row.parentElement!.appendChild(ghost);
      e.dataTransfer.setDragImage(ghost, e.clientX - box.left, e.clientY - box.top);
      setTimeout(() => ghost.remove());
      setDragged(issue);
    },
    'data-lifted': dragged?.id === issue.id || undefined,
    onDragEnd: () => { setDragged(null); setOver(null); },
    style: { viewTransitionName: `backlog-${issue.id}` } as React.CSSProperties,
  });

  const openForm = () => setForm({ name: `Sprint ${(sprints.data?.length ?? 0) + 1}`, startDate: iso(0), weeks: 2 });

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
    <button type="button" className="bl-create" onClick={() => setComposing(true)}><Plus size={16} />Add an issue</button>
  ));

  const planned = open.filter((s) => s.status === 'planned');
  const next = planned.find((s) => s.id === picked) ?? planned[0];
  const running = open.find((s) => s.status === 'active');
  const inSprint = (id: string) => all.filter((i) => i.sprintId === id).sort(byPriority);
  const waiting = all.filter((i) => !i.sprintId && i.status !== 'done').sort(byPriority);
  const nextItems = next ? inSprint(next.id) : [];
  const runItems = running ? inSprint(running.id) : [];
  const done = runItems.filter((i) => i.status === 'done').length;
  const left = running ? Math.round((day(running.endDate).getTime() - day(iso(0)).getTime()) / 86400000) : 0;
  const complete = () => {
    if (!running) return;
    if (!confirming) return setConfirming(true);
    setConfirming(false);
    void changeSprint({ projectId, sprintId: running.id, action: 'complete' });
  };

  return (
    <div className="bl">
      <header className="bl-head">
        <div>
          <h1>Sprint planning</h1>
          <p>Choose what goes into the next sprint.</p>
        </div>
        {isLead && <button type="button" className="bl-btn primary bl-new" onClick={openForm}><Plus size={16} aria-hidden="true" />New sprint</button>}
      </header>

      {(issues.isError || sprints.isError) && <ErrorBanner message="Could not load the backlog." />}
      {adding.isError && <ErrorBanner message="Could not create the issue. Please try again." />}
      {changing.isError && <ErrorBanner message="That did not work. Please try again." />}

      {issues.isLoading || sprints.isLoading ? (
        <div className="bl-skeleton" aria-label="Loading backlog" />
      ) : (
        <div className="bl-cols">
          <section aria-labelledby="bl-list" {...zone(null)}>
            <div className="bl-list-head">
              <h2 id="bl-list">Backlog <span>{waiting.length}</span></h2>
            </div>
            <ol className="bl-list">
              {waiting.map((issue, n) => {
                const Prio = PRIORITY_ICON[issue.priority];
                return (
                <li key={issue.id} className={landed === issue.id ? 'bl-row landed' : 'bl-row'} {...drag(issue)}>
                  <span className="bl-rank">{n + 1}</span>
                  {typeMark(issue.type)}
                  <div className="bl-main">
                    <Link to={`/projects/${projectId}/issues/${issue.id}`} state={{ from: 'backlog' }} draggable={false}>{issue.title}</Link>
                    <span className="bl-key">{issue.key}</span>
                  </div>
                  <div className="bl-meta">
                    <span className="bl-status" data-s={issue.status}>{STATUS_LABEL[issue.status]}</span>
                    {issue.priority !== 'medium' && <span className="bl-prio" data-p={issue.priority}><Prio size={16} aria-hidden="true" />{PRIORITY_LABEL[issue.priority]}</span>}
                  </div>
                  {person(issue)}
                  {canWrite && next && (
                    <button type="button" className="bl-btn bl-plan" aria-label={`Plan ${issue.key} for ${next.name}`} onClick={() => void move(issue, next.id)}>+ {next.name}</button>
                  )}
                </li>
                );
              })}
            </ol>
            {!waiting.length && <p className="bl-note">Your backlog is empty.</p>}
            {(issues.data?.total ?? 0) > 100 && <p className="bl-note">Showing the first 100 issues.</p>}
            {composer}
          </section>

          <aside>
            {running && (
              <section className="bl-card running" aria-label="Current sprint" {...zone(running.id)}>
                <div className="bl-card-head">
                  <div>
                    <h2>{running.name}</h2>
                    <span>Running, {short(running.startDate)} to {short(running.endDate)}</span>
                  </div>
                  <span className="bl-left" data-late={left < 0 || undefined}>{plural(Math.abs(left), 'day')} {left < 0 ? 'overdue' : 'left'}</span>
                </div>
                <SprintRing done={done} total={runItems.length} />
                {isLead && (
                  <button type="button" className="bl-btn primary wide" disabled={changing.isLoading} onClick={complete} onBlur={() => setConfirming(false)}>
                    {!confirming ? 'Complete sprint' : done < runItems.length ? `Confirm, ${runItems.length - done} go back to backlog` : 'Confirm completion'}
                  </button>
                )}
              </section>
            )}

            <section className="bl-card upcoming" aria-label="Next sprint" {...(next ? zone(next.id) : {})}>
              {next ? (
                <>
                  <div className="bl-card-head"><h2>Next up: {next.name}</h2><span className="bl-count">{nextItems.length} planned</span></div>
                  {planned.length > 1 && (
                    <div className="bl-pick" role="group" aria-label="Choose sprint">
                      {planned.map((s) => <button key={s.id} type="button" aria-pressed={s.id === next.id} onClick={() => setPicked(s.id)}>{s.name}</button>)}
                    </div>
                  )}
                  {nextItems.length ? (
                    <ul className="bl-planned">
                      {nextItems.map((issue) => (
                        <li key={issue.id} className={landed === issue.id ? 'landed' : undefined} {...drag(issue)}>
                          <Link to={`/projects/${projectId}/issues/${issue.id}`} state={{ from: 'backlog' }} draggable={false}>{issue.title}</Link>
                          {canWrite && <button type="button" className="bl-icon" aria-label={`Remove ${issue.key} from ${next.name}`} onClick={() => void move(issue, null)}><X size={16} /></button>}
                        </li>
                      ))}
                    </ul>
                  ) : <div className="bl-drop">
                      <img src={workArt} alt="" />
                      <p>Press “+ {next.name}” on an issue to add it</p>
                    </div>}
                  {isLead && !running && nextItems.length > 0 && (
                    <button type="button" className="bl-btn primary wide" disabled={changing.isLoading}
                      onClick={() => changeSprint({ projectId, sprintId: next.id, action: 'start' })}>Start sprint</button>
                  )}
                  {isLead && running && <p className="bl-note">Finish {running.name} before starting this one.</p>}
                </>
              ) : <p className="bl-note">No sprint planned yet.</p>}
            </section>
          </aside>
        </div>
      )}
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
