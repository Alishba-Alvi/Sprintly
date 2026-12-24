import { isValidTransition } from './issue-status.constants';

describe('issue status workflow', () => {
  it.each([
    ['to_do', 'in_progress'],
    ['in_progress', 'in_review'],
    ['in_review', 'done'],
  ] as const)('allows %s -> %s', (from, to) => {
    expect(isValidTransition(from, to)).toBe(true);
  });

  it.each([
    ['to_do', 'done'],
    ['to_do', 'in_review'],
  ] as const)('rejects %s -> %s', (from, to) => {
    expect(isValidTransition(from, to)).toBe(false);
  });
});
