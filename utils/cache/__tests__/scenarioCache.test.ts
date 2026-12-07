import { cacheKey, invalidate, read, reset, write } from '../scenarioCache';

const ANSWER = { status: 200, body: { gqueries: { co2: 50 } } };
const TOKEN = 'token';

const originalEnv = { ...process.env };

beforeEach(() => {
  reset();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  process.env = { ...originalEnv };
});

describe('the key', () => {
  it('ignores the order the gqueries were asked for in', () => {
    expect(cacheKey(3, ['b', 'a'], TOKEN)).toBe(cacheKey(3, ['a', 'b'], TOKEN));
  });

  it('keeps two sessions apart', () => {
    expect(cacheKey(3, ['a'], TOKEN)).not.toBe(cacheKey(4, ['a'], TOKEN));
  });

  it('keeps two query lists apart', () => {
    expect(cacheKey(3, ['a'], TOKEN)).not.toBe(cacheKey(3, ['a', 'b'], TOKEN));
  });

  it('keeps two callers apart', () => {
    expect(cacheKey(3, ['a'], TOKEN)).not.toBe(cacheKey(3, ['a'], 'other'));
  });

  it('keeps a caller apart from guests', () => {
    expect(cacheKey(3, ['a'], TOKEN)).not.toBe(cacheKey(3, ['a'], undefined));
  });

  it('does not hold the token itself', () => {
    expect(cacheKey(3, ['a'], 'secret-token')).not.toContain('secret-token');
  });
});

describe('storing an answer', () => {
  it('serves it back for the same session and queries', () => {
    write(3, ['co2'], TOKEN, ANSWER);

    expect(read(3, ['co2'], TOKEN)).toEqual(ANSWER);
  });

  it('serves it back whatever order the queries arrive in', () => {
    write(3, ['co2', 'costs'], TOKEN, ANSWER);

    expect(read(3, ['costs', 'co2'], TOKEN)).toEqual(ANSWER);
  });

  it('does not answer for another session', () => {
    write(3, ['co2'], TOKEN, ANSWER);

    expect(read(4, ['co2'], TOKEN)).toBeUndefined();
  });

  it('does not answer for a different query list', () => {
    write(3, ['co2'], TOKEN, ANSWER);

    expect(read(3, ['co2', 'costs'], TOKEN)).toBeUndefined();
  });

  it('does not answer another caller', () => {
    write(3, ['co2'], TOKEN, ANSWER);

    expect(read(3, ['co2'], 'other')).toBeUndefined();
  });

  it('does not answer a guest', () => {
    write(3, ['co2'], TOKEN, ANSWER);

    expect(read(3, ['co2'], undefined)).toBeUndefined();
  });

  it('answers a guest what another guest was told', () => {
    write(3, ['co2'], undefined, ANSWER);

    expect(read(3, ['co2'], undefined)).toEqual(ANSWER);
  });

  it('keeps nothing that is not a 200, because an error is cheap to ask for again', () => {
    write(3, ['co2'], TOKEN, { status: 422, body: { errors: ['nope'] } });

    expect(read(3, ['co2'], TOKEN)).toBeUndefined();
  });

  it('keeps nothing when the engine sent no body', () => {
    write(3, ['co2'], TOKEN, { status: 200, body: undefined });

    expect(read(3, ['co2'], TOKEN)).toBeUndefined();
  });
});

describe('the safety net TTL', () => {
  it('still answers just inside it', () => {
    write(3, ['co2'], TOKEN, ANSWER);
    jest.advanceTimersByTime(299_000);

    expect(read(3, ['co2'], TOKEN)).toEqual(ANSWER);
  });

  it('stops answering once it has passed, so a lost notice cannot stale a column forever', () => {
    write(3, ['co2'], TOKEN, ANSWER);
    jest.advanceTimersByTime(300_001);

    expect(read(3, ['co2'], TOKEN)).toBeUndefined();
  });
});

describe('invalidating a session', () => {
  it('drops every query list that session had', () => {
    write(3, ['co2'], TOKEN, ANSWER);
    write(3, ['costs'], TOKEN, ANSWER);

    expect(invalidate(3)).toBe(2);
    expect(read(3, ['co2'], TOKEN)).toBeUndefined();
    expect(read(3, ['costs'], TOKEN)).toBeUndefined();
  });

  it('drops what every caller was told', () => {
    write(3, ['co2'], TOKEN, ANSWER);
    write(3, ['co2'], undefined, ANSWER);

    expect(invalidate(3)).toBe(2);
  });

  it('leaves another session alone', () => {
    write(3, ['co2'], TOKEN, ANSWER);
    write(4, ['co2'], TOKEN, ANSWER);

    invalidate(3);

    expect(read(4, ['co2'], TOKEN)).toEqual(ANSWER);
  });

  it('reports nothing evicted when it held nothing', () => {
    expect(invalidate(3)).toBe(0);
  });
});

describe('the entry limit', () => {
  it('drops the oldest rather than growing without bound', () => {
    process.env.COLLECTIONS_SCENARIO_CACHE_MAX_ENTRIES = '2';

    write(3, ['a'], TOKEN, ANSWER);
    write(3, ['b'], TOKEN, ANSWER);
    write(3, ['c'], TOKEN, ANSWER);

    expect(read(3, ['a'], TOKEN)).toBeUndefined();
    expect(read(3, ['b'], TOKEN)).toEqual(ANSWER);
    expect(read(3, ['c'], TOKEN)).toEqual(ANSWER);
  });

  it('counts a rewritten entry as the newest, not the oldest', () => {
    process.env.COLLECTIONS_SCENARIO_CACHE_MAX_ENTRIES = '2';

    write(3, ['a'], TOKEN, ANSWER);
    write(3, ['b'], TOKEN, ANSWER);
    write(3, ['a'], TOKEN, ANSWER);
    write(3, ['c'], TOKEN, ANSWER);

    expect(read(3, ['a'], TOKEN)).toEqual(ANSWER);
    expect(read(3, ['b'], TOKEN)).toBeUndefined();
  });
});
