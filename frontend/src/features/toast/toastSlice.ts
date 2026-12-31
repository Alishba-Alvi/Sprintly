import { createSlice, isFulfilled, isRejectedWithValue, nanoid, type Middleware, type PayloadAction } from '@reduxjs/toolkit';

export type Toast = { id: string; kind: 'success' | 'error'; title?: string; message: string };

const toastSlice = createSlice({
  name: 'toast',
  initialState: [] as Toast[],
  reducers: {
    addToast: (state, action: PayloadAction<Toast>) => {
      state.push(action.payload);
    },
    removeToast: (state, action: PayloadAction<string>) => state.filter((t) => t.id !== action.payload),
  },
});

export const { addToast, removeToast } = toastSlice.actions;
export default toastSlice.reducer;

// Auth screens already show their own messages.
const SILENT = ['register', 'login', 'logout', 'refresh', 'verifyEmail', 'resendVerification','transitionIssue'];

// Server errors that deserve plainer words and a next step.
const FRIENDLY: Record<string, { title: string; message: string }> = {
  'Cannot demote the last remaining Lead from a project': {
    title: "You're the only Lead",
    message: 'Make someone else a Lead first, then change this role.',
  },
};

// One place that turns every API mutation result into a toast.
export const toastMiddleware: Middleware = (store) => (next) => (action) => {
  if (isFulfilled(action) || isRejectedWithValue(action)) {
    const arg = (action.meta as { arg?: { type?: string; endpointName?: string; originalArgs?: { body?: object } } }).arg;
    // The backlog reports sprint moves itself, with Undo.
    const body = arg?.originalArgs?.body;
    // A comment's body is a string, and 'in' throws on a string.
    const sprintMove = typeof body === 'object' && body !== null && 'sprintId' in body;
    if (arg?.type === 'mutation' && !sprintMove && !SILENT.includes(arg.endpointName ?? '')) {
      const failed = isRejectedWithValue(action);
      const message = (action.payload as { data?: { message?: string | string[] } } | undefined)?.data?.message;
      const text = [message ?? 'Please try again.'].flat().join(', ');
      store.dispatch(
        addToast({
          id: nanoid(),
          kind: failed ? 'error' : 'success',
          ...(failed ? FRIENDLY[text] ?? { message: text } : { message: '' }),
        }),
      );
    }
  }
  return next(action);
};
