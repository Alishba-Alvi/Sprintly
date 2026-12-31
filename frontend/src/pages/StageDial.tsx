import { Circle, CircleCheck, Clock, Eye } from 'lucide-react';
import type { IssueStatus } from '../utils/issue-status';

// One matching outline icon per stage.
const ICON = { to_do: Circle, in_progress: Clock, in_review: Eye, done: CircleCheck };

export function StageDial({ status }: { status: IssueStatus }) {
  const Icon = ICON[status];
  return (
    <span className="bd-dial" aria-hidden="true">
      <Icon size={16} strokeWidth={2} />
    </span>
  );
}
