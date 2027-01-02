import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  Check,
  ChevronDown,
  CircleCheck,
  ArrowRight,
  ClipboardList,
  Eye,
  PartyPopper,
  Play,
  Hourglass,
  Folder,
  Plus,
  UserRoundX,
} from 'lucide-react'
import {
  api,
  useGetMyProjectsQuery,
  useListSprintsQuery,
  useTransitionIssueMutation,
  type Issue,
} from '../app/api'
import type { RootState } from '../app/store'
import { CountUp } from './Delight'
import { Activity } from './OverviewExtras'
import './overview.css'
import './softScroll.css'

const STATUS = {
  to_do: 'Not started',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Completed',
} as const
const KEYS = Object.keys(STATUS) as Issue['status'][]
// The one allowed next step for each status.
const NEXT = {
  to_do: ['in_progress', 'Start', Play, 'Start'],
  in_progress: ['in_review', 'Send to review', Eye, 'Review'],
  in_review: ['done', 'Mark done', Check, 'Done'],
} as const
type Note = { text: string; kind: 'step' | 'done' | 'milestone' | 'error' }
const day = (v: string) =>
  new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

// Whole calendar days from today to the sprint's end date.
function timeLeft(end: string, now: Date) {
  const days = Math.round(
    (new Date(`${end.slice(0, 10)}T00:00`).getTime() -
      new Date(now).setHours(0, 0, 0, 0)) /
      86400000,
  )
  const n = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`
  return days > 0 ? `${n} left` : days === 0 ? 'Ends today' : `${n} overdue`
}

function Load({ id }: { id: string }) {
  api.useGetBoardQuery(id)
  useListSprintsQuery(id)
  return null
}

export default function Overview() {
  const state = useSelector((s: RootState) => s)
  const me = state.auth.user?.id
  const { data: projects, isLoading, isError } = useGetMyProjectsQuery()
  const [only, setOnly] = useState('')
  const [metric, setMetric] = useState(0)
  const [segment, setSegment] = useState<Issue['status'] | ''>('')
  const [transition, moving] = useTransitionIssueMutation()
  const [note, setNote] = useState<Note | null>(null)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), 4500)
    return () => clearTimeout(timer)
  }, [note])
  const [mineOnly, setMineOnly] = useState(false)
  const [all, setAll] = useState(false)
  const [allAlerts, setAllAlerts] = useState(false)
  const tableBox = useRef<HTMLDivElement>(null)
  const sliding = useRef(false)
  function toggleAll() {
    const box = tableBox.current
    if (!box || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setAll(!all)
    if (sliding.current) return
    sliding.current = true
    const from = box.offsetHeight
    let to: number
    if (all) {
      // Closing: keep the extra rows on screen until the slide has finished.
      const extra = [...box.querySelectorAll<HTMLElement>('tbody tr')].slice(8)
      to = from - extra.reduce((sum, row) => sum + row.offsetHeight, 0)
    } else {
      flushSync(() => setAll(true))
      to = box.offsetHeight
    }
    box.style.overflow = 'hidden'
    const slide = box.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 300, easing: 'ease-in-out', fill: 'forwards' })
    slide.onfinish = () => {
      if (all) flushSync(() => setAll(false))
      slide.cancel()
      box.style.overflow = ''
      sliding.current = false
    }
  }
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  const [weekAgo] = useState(() => Date.now() - 7 * 86400000)

  const rows = (projects ?? []).map((p) => ({
    ...p,
    issues:
      api.endpoints.getBoard
        .select(p.id)(state)
        .data?.flatMap((c) => c.issues) ?? [],
    sprint: api.endpoints.listSprints
      .select(p.id)(state)
      .data?.find((s) => s.status === 'active'),
  }))
  // Show no numbers until every board has answered, so loading never looks like an empty account.
  const boards = (projects ?? []).map((p) =>
    api.endpoints.getBoard.select(p.id)(state),
  )
  const failed = isError || boards.some((b) => b.isError)
  const loading = isLoading || boards.some((b) => !b.data && !b.isError)
  const shown = only ? rows.filter((r) => r.id === only) : rows
  const issues = shown.flatMap((r) => r.issues)
  const recent = [...issues].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )
  const count = (s: Issue['status']) =>
    issues.filter((i) => i.status === s).length
  const share = (s: Issue['status']) =>
    issues.length ? (count(s) / issues.length) * 100 : 0
  const fresh = (list: Issue[]) =>
    list.filter((i) => Date.parse(i.createdAt) >= weekAgo).length
  const target = only || (projects?.length === 1 ? projects[0].id : '')

  const stats = [
    ['Total tasks', issues, ClipboardList],
    [
      'In progress',
      issues.filter((i) => i.status === 'in_progress'),
      Hourglass,
    ],
    ['Completed', issues.filter((i) => i.status === 'done'), CircleCheck],
    [
      'Unassigned',
      issues.filter((i) => !i.assigneeId && i.status !== 'done'),
      UserRoundX,
    ],
  ] as const
  const [metricName, metricList] = stats[metric]
  const listed = recent.filter((i) =>
    segment ? i.status === segment : metricList.some((m) => m.id === i.id),
  )

  const rowsList = mineOnly ? listed.filter((i) => i.assigneeId === me) : listed
  const attention = issues
    .filter((i) => i.status !== 'done')
    .map((i) => {
      const idle = Math.floor(
        (now.getTime() - Date.parse(i.updatedAt)) / 86400000,
      )
      const why =
        i.priority === 'critical' || i.priority === 'high'
          ? `${i.priority} priority`
          : idle >= 7
            ? `no update for ${idle} days`
            : ''
      return { i, why }
    })
    .filter((a) => a.why)
  const myOpen = rows
    .flatMap((r) => r.issues)
    .filter((i) => i.assigneeId === me && i.status !== 'done').length
  const hour = now.getHours()
  const hello =
    hour >= 5 && hour < 12
      ? 'Good morning'
      : hour >= 12 && hour < 17
        ? 'Good afternoon'
        : 'Good evening'
  const toggle = (s: Issue['status']) =>
    setSegment((current) => (current === s ? '' : s))

  async function advance(i: Issue) {
    if (i.status === 'done') return
    const [status, label] = NEXT[i.status]
    try {
      await transition({
        projectId: i.projectId,
        issueId: i.id,
        status,
      }).unwrap()
    } catch {
      setNote({
        kind: 'error',
        text: `Couldn’t update ${i.key}. You may only have view access.`,
      })
      return
    }
    if (status !== 'done')
      return setNote({
        kind: 'step',
        text: `${i.key}: ${label.toLowerCase()} ✓`,
      })
    const project = rows.find((r) => r.id === i.projectId)
    const total = project?.issues.length ?? 0
    const done =
      (project?.issues.filter((x) => x.status === 'done' && x.id !== i.id)
        .length ?? 0) + 1
    const crossed = [1, 0.75, 0.5, 0.25].find(
      (m) => done / total >= m && (done - 1) / total < m,
    )
    setNote(
      crossed
        ? {
            kind: 'milestone',
            text:
              crossed === 1
                ? `Every task in ${project!.name} is finished!`
                : `${project!.name} passed ${crossed * 100}%. Nice work.`,
          }
        : { kind: 'done', text: `${i.key} finished. ${total - done} to go.` },
    )
  }

  return (
    <div className="ov">
      {projects?.map((p) => (
        <Load key={p.id} id={p.id} />
      ))}
      <header className="ov-head">
        <div className="ov-hello">
          <h1>
            {hello}
            {state.auth.user?.name
              ? `, ${state.auth.user.name.split(' ')[0]}`
              : ''}
          </h1>
          {!loading && !failed && (
            <p>
              {myOpen ? (
                <>
                  You have{' '}
                  <b>
                    {myOpen} open {myOpen === 1 ? 'task' : 'tasks'}
                  </b>
                  .
                </>
              ) : (
                'You’re all caught up.'
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          className="ov-pick"
          popoverTarget="ov-projects-menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            const menu = document.getElementById('ov-projects-menu')!
            menu.style.top = `${box.bottom + 6}px`
            menu.style.left = `${Math.max(8, box.right - 232)}px`
          }}
        >
          {rows.find((r) => r.id === only)?.name ?? 'All projects'}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
        <div id="ov-projects-menu" popover="auto" className="ov-menu">
          {[
            {
              id: '',
              name: 'All projects',
              issues: rows.flatMap((r) => r.issues),
            },
            ...rows,
          ].map((r, n) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={only === r.id}
              popoverTarget="ov-projects-menu"
              popoverTargetAction="hide"
              onClick={() => setOnly(r.id)}
            >
              <i data-n={n % 4} aria-hidden="true" />
              <span>{r.name}</span>
              <small aria-label={`${r.issues.length} tasks`}>
                {r.issues.length}
              </small>
              <Check size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
        {target ? (
          <Link className="ov-btn main" to={`/projects/${target}/issues/new`}>
            <Plus size={15} /> Create task
          </Link>
        ) : (
          !!projects?.length && (
            <>
              <button
                type="button"
                className="ov-btn main"
                popoverTarget="ov-create-menu"
                onClick={(e) => {
                  const box = e.currentTarget.getBoundingClientRect()
                  const menu = document.getElementById('ov-create-menu')!
                  menu.style.top = `${box.bottom + 6}px`
                  menu.style.left = `${Math.max(8, box.right - 232)}px`
                }}
              >
                <Plus size={15} /> Create task <ChevronDown size={14} />
              </button>
              <div id="ov-create-menu" popover="auto" className="ov-menu">
                <p>Create in which project?</p>
                {rows.map((r, n) => (
                  <Link key={r.id} to={`/projects/${r.id}/issues/new`}>
                    <i data-n={n % 4} aria-hidden="true" />
                    <span>{r.name}</span>
                  </Link>
                ))}
              </div>
            </>
          )
        )}
        <Link className="ov-btn" to={{ search: '?new=project' }}>
          <Plus size={15} /> Add project
        </Link>
      </header>
      {failed && (
        <p role="alert" className="ov-fail">
          Some of your work didn’t load, so the numbers are hidden.{' '}
          <button type="button" onClick={() => window.location.reload()}>
            Try again
          </button>
        </p>
      )}

      <div role="status" className="ov-note-slot">
        {note && (
          <p key={note.text} className={`ov-note ${note.kind}`}>
            <span>
              {note.kind === 'milestone' ? (
                <PartyPopper size={16} />
              ) : note.kind === 'error' ? (
                '!'
              ) : (
                <Check size={16} />
              )}
              {(note.kind === 'done' || note.kind === 'milestone') &&
                [0, 1, 2, 3, 4, 5].map((n) => (
                  <i key={n} style={{ '--n': n } as React.CSSProperties} />
                ))}
            </span>
            {note.text}
          </p>
        )}
      </div>

      {loading && !failed && (
        <div className="ov-wait" role="status" aria-label="Loading your work">
          {['tile', 'tile', 'tile', 'tile', 'wide', 'side'].map((kind, n) => (
            <i key={n} className={kind} />
          ))}
        </div>
      )}
      {!loading && !failed && (
        <div className="ov-grid">
          <div className="ov-main">
            <ul className="ov-stats">
              {stats.map(([label, list, Icon]) => (
                <li key={label}>
                  <button
                    type="button"
                    className="ov-card"
                    aria-pressed={
                      metric === stats.findIndex((x) => x[0] === label)
                    }
                    title={
                      label === 'Unassigned'
                        ? 'Open tasks with no assignee. Click to list them.'
                        : `Click to list ${label.toLowerCase()}`
                    }
                    onClick={() => {
                      setMetric(stats.findIndex((x) => x[0] === label))
                      setSegment('')
                    }}
                  >
                    <span>
                      {label}
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <strong>
                      <CountUp value={list.length} />
                    </strong>
                    {fresh(list) > 0 && (
                      <small>+{fresh(list)} new this week</small>
                    )}
                  </button>
                </li>
              ))}
            </ul>

            <section aria-label="Project overview">
              <h2>Project overview</h2>
              {projects && !projects.length && (
                <div className="ov-blank">
                  <Folder size={28} aria-hidden="true" />
                  <strong>No projects yet</strong>
                  <p>Projects hold your tasks, sprints and team.</p>
                  <Link className="ov-btn main" to={{ search: '?new=project' }}>
                    Create your first project
                  </Link>
                </div>
              )}
              <div className="ov-projects">
                {shown.map((r) => {
                  // Same scope as the sidebar: the active sprint if there is one.
                  const scope = r.sprint
                    ? r.issues.filter((i) => i.sprintId === r.sprint!.id)
                    : r.issues
                  const tally = [...KEYS]
                    .reverse()
                    .map(
                      (k) =>
                        [
                          k,
                          scope.filter((i) => i.status === k).length,
                        ] as const,
                    )
                  const done = scope.filter((i) => i.status === 'done').length
                  const percent = scope.length
                    ? Math.round((done / scope.length) * 100)
                    : 0
                  const outside = r.issues.length - scope.length
                  return (
                    <Link
                      key={r.id}
                      to={`/projects/${r.id}/board`}
                      className={
                        percent === 100 ? 'ov-folder complete' : 'ov-folder'
                      }
                    >
                      <span className="ov-pj-top">
                        <Folder size={18} aria-hidden="true" />
                        <strong>{r.name}</strong>
                        {r.sprint && <em>{timeLeft(r.sprint.endDate, now)}</em>}
                      </span>
                      <small>
                        {r.sprint
                          ? `${r.sprint.name} · ends ${day(r.sprint.endDate)}`
                          : 'No active sprint · showing all tasks'}
                      </small>
                      {scope.length ? (
                        <>
                          <span className="ov-pj-score">
                            <span>
                              <b>{done}</b> of {scope.length}{' '}
                              {r.sprint ? 'sprint ' : ''}
                              {scope.length === 1 ? 'task' : 'tasks'} done
                            </span>
                            <b>{percent}%</b>
                          </span>
                          <span className="ov-pj-bar" aria-hidden="true">
                            {tally.map(
                              ([k, n]) =>
                                n > 0 && (
                                  <i
                                    key={k}
                                    className={k}
                                    style={{ flexGrow: n }}
                                  />
                                ),
                            )}
                          </span>
                          <span className="ov-pj-keys">
                            {tally.map(
                              ([k, n]) =>
                                n > 0 && (
                                  <span key={k} className={k}>
                                    <i aria-hidden="true" />
                                    {n} {STATUS[k].toLowerCase()}
                                  </span>
                                ),
                            )}
                          </span>
                          {outside > 0 && (
                            <span className="ov-pj-outside">
                              {outside} more {outside === 1 ? 'task' : 'tasks'} outside this sprint
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="ov-pj-empty">
                          <span>
                            {outside > 0
                              ? `Nothing in this sprint yet. ${outside} ${outside === 1 ? 'task is' : 'tasks are'} outside it.`
                              : r.sprint
                                ? 'Nothing in this sprint yet'
                                : 'No tasks yet'}
                          </span>
                          <b>
                            Open board <ArrowRight size={13} aria-hidden="true" />
                          </b>
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            </section>

            <section className="ov-card ov-table">
              <h2>
                {segment
                  ? STATUS[segment]
                  : metric
                    ? metricName
                    : 'Tasks overview'}
                <small>
                  {all ? rowsList.length : Math.min(rowsList.length, 8)} of{' '}
                  {rowsList.length}
                </small>
                <span className="ov-who" role="group" aria-label="Whose tasks">
                  <button
                    type="button"
                    aria-pressed={!mineOnly}
                    onClick={() => setMineOnly(false)}
                  >
                    Everyone
                  </button>
                  <button
                    type="button"
                    aria-pressed={mineOnly}
                    onClick={() => setMineOnly(true)}
                  >
                    My tasks
                  </button>
                </span>
              </h2>
              <div ref={tableBox}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Updated</th>
                    <th>Priority</th>
                    <th>Assignee</th>
                    <th>Status</th>
                    <th>Next</th>
                  </tr>
                </thead>
                <tbody>
                  {(all ? rowsList : rowsList.slice(0, 8)).map((i) => (
                    <tr key={i.id}>
                      <td>
                        <Link
                          title={i.title}
                          to={`/projects/${i.projectId}/issues/${i.id}`}
                        >
                          <span className="ov-title">{i.title}</span>
                          <span className="ov-key">{i.key}</span>
                        </Link>
                      </td>
                      <td>{day(i.updatedAt)}</td>
                      <td>
                        <span className={`ov-pill ${i.priority}`}>
                          {i.priority}
                        </span>
                      </td>
                      <td>
                        {i.assigneeId === me ? (
                          'You'
                        ) : i.assigneeId ? (
                          'Teammate'
                        ) : (
                          <span
                            className="ov-nobody"
                            title="Unassigned"
                            role="img"
                            aria-label="Unassigned"
                          >
                            –
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          key={i.status}
                          className={`ov-status ${i.status}`}
                        >
                          {STATUS[i.status]}
                        </span>
                      </td>
                      <td className="ov-act">
                        {i.status === 'done' ? (
                          <CircleCheck
                            size={20}
                            className="ov-finished"
                            aria-label="Completed"
                          />
                        ) : (
                          (() => {
                            const [, label, Icon, short] = NEXT[i.status]
                            return (
                              <button
                                type="button"
                                className={`ov-step ${i.status}`}
                                title={label}
                                aria-label={`${label}: ${i.title}`}
                                disabled={moving.isLoading}
                                onClick={() => advance(i)}
                              >
                                <Icon size={13} aria-hidden="true" />
                                <span>{short}</span>
                              </button>
                            )
                          })()
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              {!rowsList.length && (
                <p className="ov-none">
                  {mineOnly
                    ? 'None of these are assigned to you.'
                    : recent.length
                      ? 'No tasks match this metric.'
                      : 'No tasks yet. Create one to get started.'}
                </p>
              )}
              {rowsList.length > 8 && (
                <button
                  type="button"
                  className="ov-more"
                  aria-expanded={all}
                  onClick={toggleAll}
                >
                  {all ? 'Show less' : `Show ${rowsList.length - 8} more ${rowsList.length - 8 === 1 ? 'task' : 'tasks'}`}
                <ChevronDown size={14} aria-hidden="true" />
                </button>
              )}
            </section>
          </div>

          <aside>
            <section className="ov-card">
              <h2>Task progress</h2>
              <p className="ov-hint">
                {count('done')} of {issues.length} {issues.length === 1 ? 'task' : 'tasks'} completed
              </p>
              <div className="ov-gauge">
                <svg viewBox="0 0 200 110" aria-hidden="true">
                  <path d="M16 100 A84 84 0 0 1 184 100" className="base" />
                  {KEYS.map(
                    (k, n) =>
                      share(k) > 0 && (
                        <path
                          key={k}
                          d="M16 100 A84 84 0 0 1 184 100"
                          pathLength="100"
                          className={segment && segment !== k ? `${k} dim` : k}
                          strokeDasharray={`${Math.max(share(k) - 1, 0.5)} 200`}
                          strokeDashoffset={
                            -KEYS.slice(0, n).reduce((t, x) => t + share(x), 0)
                          }
                          onClick={() => toggle(k)}
                        >
                          <title>{`${STATUS[k]}: ${count(k)} of ${issues.length}`}</title>
                        </path>
                      ),
                  )}
                </svg>
                <p key={segment}>
                  {segment ? STATUS[segment] : 'done'}
                  <b>
                    <CountUp
                      value={
                        segment ? count(segment) : Math.round(share('done'))
                      }
                    />
                    {!segment && '%'}
                  </b>
                </p>
              </div>
              <ul className="ov-legend">
                {KEYS.map((k) => (
                  <li key={k} className={k}>
                    <button
                      type="button"
                      aria-pressed={segment === k}
                      onClick={() => toggle(k)}
                    >
                      <i />
                      {STATUS[k]}
                      <small>{count(k)}</small>
                      <b>{Math.round(share(k))}%</b>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="ov-card">
              <h2>
                Needs attention
                {attention.length > 0 && <small>{attention.length}</small>}
              </h2>
              {attention.length > 0 && (
                <p className="ov-hint">High priority, or untouched for a week.</p>
              )}
              <ol className="ov-alerts">
                {(allAlerts ? attention : attention.slice(0, 4)).map(({ i, why }) => (
                  <li key={i.id} className={i.priority}>
                    <Link to={`/projects/${i.projectId}/issues/${i.id}`}>
                      <strong title={i.title}>{i.title}</strong>
                      <small>
                        {i.key}
                        <em>{why}</em>
                        {!i.assigneeId && <span>unassigned</span>}
                      </small>
                    </Link>
                  </li>
                ))}
              </ol>
              {attention.length > 4 && (
                <button
                  type="button"
                  className="ov-link"
                  aria-expanded={allAlerts}
                  onClick={() => setAllAlerts(!allAlerts)}
                >
                  {allAlerts ? 'Show less' : `Show ${attention.length - 4} more`}
                </button>
              )}
              {!attention.length && (
                <div className="ov-clear">
                  <span aria-hidden="true">
                    <Check size={18} strokeWidth={2.5} />
                  </span>
                  <strong>All clear</strong>
                  <p>No high priority tasks, and nothing idle for a week.</p>
                </div>
              )}
            </section>

            <section className="ov-card ov-activity">
              <h2>Latest activity</h2>
              <ol className="ov-feed ov-log soft-scroll">
                {recent.slice(0, 6).map((i) => (
                  <Activity key={i.id} issue={i} />
                ))}
                <li className="ov-none">No activity yet.</li>
              </ol>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}
