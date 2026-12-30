import type { IssueStatus } from '../utils/issue-status';

// The dial fills as work moves forward: empty, half, three quarters, complete.
const WEDGE: Partial<Record<IssueStatus, string>> = {
  in_progress: 'M12 12V6a6 6 0 0 1 0 12Z',
  in_review: 'M12 12V6a6 6 0 1 1-6 6Z',
};

export function StageDial({ status }: { status: IssueStatus }) {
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
