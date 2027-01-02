// The backend's own explanation when it sends one (validation, permissions), otherwise the fallback.
export function apiError(err: unknown, fallback: string): string {
  const { status, data } = err as { status?: number | string; data?: { message?: string | string[] } };
  if (status === 429) return 'Too many requests. Wait a minute, then try again.';
  if (status === 'FETCH_ERROR') return 'Can’t reach the server. Check your connection and try again.';
  return [data?.message].flat()[0] ?? fallback;
}
