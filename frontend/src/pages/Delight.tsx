import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Target } from 'lucide-react';
import { useTransitionIssueMutation, type Issue } from '../app/api';

const NEXT = {
  to_do: ['in_progress', 'Start it'],
  in_progress: ['in_review', 'Send to review'],
  in_review: ['done', 'Mark done'],
} as const;

export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const from = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
    const tick = (now: number) => {
      const t = Math.max(from, Math.min((now - start) / 600, 1));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

// The one task to do now, with a single button to move it forward.
export function Focus({ task }: { task?: Issue }) {
  const [move, { isLoading }] = useTransitionIssueMutation();
  const [note, setNote] = useState<{ text: string; party: boolean; n: number } | null>(null);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(timer);
  }, [note]);

  const advance = async () => {
    if (!task || task.status === 'done') return;
    const [status] = NEXT[task.status];
    try {
      await move({ projectId: task.projectId, issueId: task.id, status }).unwrap();
      const done = status === 'done';
      setNote({ text: done ? `${task.key} is done. Nicely finished.` : `${task.key} moved forward.`, party: done, n: Date.now() });
    } catch {
      setNote({ text: 'That move didn’t save. Check your access and try again.', party: false, n: Date.now() });
    }
  };

  return (
    <section className="ov-focus" aria-label="Today’s focus">
      <span className="ov-focus-icon"><Target size={20} aria-hidden="true" /></span>
      {task && task.status !== 'done' ? (
        <>
          <div key={task.id}>
            <small>Today’s focus · {task.key}</small>
            <Link to={`/projects/${task.projectId}/issues/${task.id}`}>{task.title}</Link>
          </div>
          <button type="button" onClick={advance} disabled={isLoading}>
            {task.status === 'in_review' ? <Check size={15} /> : <ArrowRight size={15} />}
            {isLoading ? 'Saving…' : NEXT[task.status][1]}
          </button>
        </>
      ) : (
        <div><small>Today’s focus</small><strong>You’re all clear. Enjoy the breathing room.</strong></div>
      )}
      <p role="status">{note?.text}</p>
      {note?.party && (
        <span key={note.n} className="ov-burst" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--a': `${i * 26}deg` } as React.CSSProperties} />)}
        </span>
      )}
    </section>
  );
}
