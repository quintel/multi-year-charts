/**
 * Data for one engine session (everything ScenarioSerializer emits), cached in Next
 *
 * The cache is invalidated by etengine, and the TTL a safety net for if an invalidation never arrives.
 * An entry answers only requests with the token it was fetched with (guests share theirs), because the
 * engine's answer depends on who asks
 */
import { createHash } from 'crypto';

export interface CachedResponse {
  status: number;
  body?: unknown;
}

interface Entry extends CachedResponse {
  sessionID: number;
  storedAt: number;
}

const store = new Map<string, Entry>();
const lastStamp = new Map<number, string>();
const lastScenarioStamp = new Map<number, string>();

// TODO: Consider TTL and Max Entries
const ttlMs = () => Number(process.env.COLLECTIONS_SCENARIO_CACHE_TTL_MS || 300_000);
const maxEntries = () => Number(process.env.COLLECTIONS_SCENARIO_CACHE_MAX_ENTRIES || 500);

// The token is hashed so the store holds no tokens
const callerOf = (token: string | undefined) =>
  token ? createHash('sha256').update(token).digest('hex') : 'guest';

/** Gquery order is a caller's accident, so it must not decide whether two reads share an entry. */
export const cacheKey = (sessionID: number, gqueries: string[], token: string | undefined) =>
  `${sessionID}:${callerOf(token)}:${[...gqueries].sort().join(',')}`;

const expired = (entry: Entry) => Date.now() - entry.storedAt > ttlMs();

export const read = (
  sessionID: number,
  gqueries: string[],
  token: string | undefined
): CachedResponse | undefined => {
  const key = cacheKey(sessionID, gqueries, token);
  const entry = store.get(key);

  if (!entry) return undefined;

  if (expired(entry)) {
    store.delete(key);
    return undefined;
  }

  return { status: entry.status, body: entry.body };
};

// Only a complete, successful answer is worth keeping
export const write = (
  sessionID: number,
  gqueries: string[],
  token: string | undefined,
  response: CachedResponse
) => {
  if (response.status !== 200 || response.body === undefined) return;

  const key = cacheKey(sessionID, gqueries, token);

  // Re-setting an existing key keeps its insertion position
  store.delete(key);
  store.set(key, { ...response, sessionID, storedAt: Date.now() });

  evictOldest();
};

const evictOldest = () => {
  while (store.size > maxEntries()) {
    const oldest = store.keys().next().value;

    if (oldest === undefined) return;

    store.delete(oldest);
  }
};

const MAX_SKEW_MS = 60_000;

// Whether a notice is worth acting on. A stamp from the future would mask every real one after it
export const isNewer = (stamp: string, seen?: string) => {
  const arrived = Date.parse(stamp);

  if (arrived > Date.now() + MAX_SKEW_MS) return false;
  if (seen === undefined) return true;

  const acted = Date.parse(seen);

  return Number.isNaN(arrived) || Number.isNaN(acted) || arrived > acted;
};

// When ETEngine last said this session changed
export const stampFor = (sessionID: number) => lastStamp.get(sessionID);

// Drops one session's data. Returns how many entries went
export const invalidate = (sessionID: number, stamp?: string): number => {
  if (stamp) {
    if (!isNewer(stamp, lastStamp.get(sessionID))) return 0;

    lastStamp.set(sessionID, stamp);
  }

  const invalidated = Array.from(store.entries())
    .filter(([, entry]) => entry.sessionID === sessionID)
    .map(([key]) => key);

  invalidated.forEach((key) => store.delete(key));

  return invalidated.length;
};

// When MyETM last said this saved scenario changed
export const scenarioStampFor = (savedScenarioID: number) => lastScenarioStamp.get(savedScenarioID);

export const recordScenarioChange = (savedScenarioID: number, stamp: string) => {
  if (!isNewer(stamp, lastScenarioStamp.get(savedScenarioID))) return false;

  lastScenarioStamp.set(savedScenarioID, stamp);

  return true;
};

// Nothing currently invalidates the whole cache, used in tests
export const reset = () => {
  store.clear();
  lastStamp.clear();
  lastScenarioStamp.clear();
};
