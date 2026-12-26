import { ArrowDown, ArrowUp, Bookmark, Bug, ChevronsUp, Circle, CircleCheck, CircleDot, CircleEllipsis, Equal, SquareCheck, Zap } from 'lucide-react';

// The same icon, colour and label for each value on every screen.
const SYMBOLS = {
  type: { task: [SquareCheck, 'Task'], bug: [Bug, 'Bug'], story: [Bookmark, 'Story'], epic: [Zap, 'Epic'] },
  priority: { critical: [ChevronsUp, 'Critical'], high: [ArrowUp, 'High'], medium: [Equal, 'Medium'], low: [ArrowDown, 'Low'] },
  status: { to_do: [Circle, 'To Do'], in_progress: [CircleDot, 'In Progress'], in_review: [CircleEllipsis, 'In Review'], done: [CircleCheck, 'Done'] },
} as const;

const TOKEN: Record<string, string> = { to_do: 'todo', in_progress: 'progress', in_review: 'review' };

export function Symbol({ kind, value, showLabel = false }: { kind: keyof typeof SYMBOLS; value: string; showLabel?: boolean }) {
  const found = (SYMBOLS[kind] as Record<string, readonly [typeof Bug, string]>)[value];
  if (!found) return null;
  const [Icon, label] = found;
  return (
    <span title={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <Icon size={16} aria-hidden="true" color={`var(--${kind}-${TOKEN[value] ?? value})`} />
      {showLabel ? label : <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>{label}</span>}
    </span>
  );
}
