import type { Store } from './store';
import type { RunRow } from './types';

/** Public status names used by the API: active | closed | superseded. */
export const apiStatus = (r: RunRow) => (r.status === 'RUNNING' ? 'active' : r.status === 'SUPERSEDED' ? 'superseded' : 'closed');

export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': '*' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `id` may be a runId (UUID) or an event ID such as EV-01 (then the newest run of that event). */
export async function findRun(store: Store, id: string): Promise<RunRow | null> {
  const key = decodeURIComponent(id).trim();
  if (UUID.test(key)) return store.getRun(key);
  return store.findLatestByEventId(key);
}
