import { createSlice, isFulfilled, isRejectedWithValue, nanoid, type Middleware, type PayloadAction } from '@reduxjs/toolkit';

export type Toast = { id: string; kind: 'success' | 'error'; message: string };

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

// One place that turns every API mutation result into a toast.
export const toastMiddleware: Middleware = (store) => (next) => (action) => {
  if (isFulfilled(action) || isRejectedWithValue(action)) {
    const arg = (action.meta as { arg?: { type?: string; endpointName?: string; originalArgs?: { body?: object } } }).arg;
    // The backlog reports sprint moves itself, with Undo.
    const sprintMove = !!arg?.originalArgs?.body && 'sprintId' in arg.originalArgs.body;
    if (arg?.type === 'mutation' && !sprintMove && !SILENT.includes(arg.endpointName ?? '')) {
      const failed = isRejectedWithValue(action);
      const message = (action.payload as { data?: { message?: string | string[] } } | undefined)?.data?.message;
      store.dispatch(
        addToast({
          id: nanoid(),
          kind: failed ? 'error' : 'success',
          message: failed ? [message ?? 'Something went wrong'].flat().join(', ') : 'Done',
        }),
      );
    }
  }
  return next(action);
};
