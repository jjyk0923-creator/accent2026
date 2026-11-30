import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getAccessToken } from '@/kis/token';
import { createKisClient, KisError } from '@/kis/client';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('getAccessToken', () => {
  const base = { baseUrl: 'https://x', appKey: 'k', appSecret: 's' };

  it('reuses a cached token that is still valid', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tok-'));
    const cachePath = join(dir, 'token.json');
    writeFileSync(cachePath, JSON.stringify({ token: 'cached', expiresAt: 10_000_000, key: 'https://x|k' }));
    let calls = 0;
    const token = await getAccessToken({
      ...base, cachePath, now: () => 1_000_000,
      fetch: (async () => { calls++; return json({}); }) as typeof fetch,
    });
    expect(token).toBe('cached');
    expect(calls).toBe(0);
  });

  it('issues a new token when the cache is expired and stores it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tok-'));
    const cachePath = join(dir, 'token.json');
    writeFileSync(cachePath, JSON.stringify({ token: 'old', expiresAt: 500, key: 'https://x|k' }));
    const fetchFn = (async () => json({ access_token: 'fresh', expires_in: 86400 })) as typeof fetch;
    const t1 = await getAccessToken({ ...base, cachePath, now: () => 1_000_000, fetch: fetchFn });
    expect(t1).toBe('fresh');
    let calls = 0;
    const t2 = await getAccessToken({
      ...base, cachePath, now: () => 1_000_000,
      fetch: (async () => { calls++; return json({}); }) as typeof fetch,
    });
    expect(t2).toBe('fresh');
    expect(calls).toBe(0);
  });
});

describe('getAccessToken cache scope', () => {
  it('ignores a cached token issued for another server or app key', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tok-'));
    const cachePath = join(dir, 'token.json');
    writeFileSync(cachePath, JSON.stringify({ token: 'mock-token', expiresAt: 10_000_000, key: 'https://mock|k' }));
    const token = await getAccessToken({
      baseUrl: 'https://live', appKey: 'k', appSecret: 's', cachePath, now: () => 1_000_000,
      fetch: (async () => json({ access_token: 'live-token', expires_in: 86400 })) as typeof fetch,
    });
    expect(token).toBe('live-token');
  });

  it('gives a readable error when the token endpoint returns non-JSON', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tok-'));
    await expect(getAccessToken({
      baseUrl: 'https://x', appKey: 'k', appSecret: 's', cachePath: join(dir, 't.json'), now: () => 1,
      fetch: (async () => new Response('<html>Forbidden</html>', { status: 403 })) as typeof fetch,
    })).rejects.toThrow(/HTTP 403/);
  });
});

describe('createKisClient', () => {
  const mk = (responses: Response[]) => {
    const sleeps: number[] = [];
    let i = 0;
    const client = createKisClient({
      baseUrl: 'https://x', appKey: 'k', appSecret: 's',
      fetch: (async () => responses[Math.min(i++, responses.length - 1)].clone()) as typeof fetch,
      getToken: async () => 'T',
      sleep: async (ms) => { sleeps.push(ms); },
      minIntervalMs: 100,
    });
    return { client, sleeps, calls: () => i };
  };

  it('retries after a rate-limit response and then succeeds', async () => {
    const { client, sleeps, calls } = mk([
      json({ rt_cd: '1', msg_cd: 'EGW00201', msg1: '초당 거래건수를 초과' }, 500),
      json({ rt_cd: '1', msg_cd: 'EGW00201', msg1: '초당 거래건수를 초과' }, 500),
      json({ rt_cd: '0', output: [{ a: 1 }] }),
    ]);
    const res = await client.get<{ output: { a: number }[] }>('/p', 'TR1', {});
    expect(res.output[0].a).toBe(1);
    expect(calls()).toBe(3);
    expect(sleeps.length).toBeGreaterThanOrEqual(2);
  });

  it('throws KisError after four consecutive rate-limit failures', async () => {
    const { client, calls } = mk([json({ rt_cd: '1', msg_cd: 'EGW00201', msg1: 'limit' }, 500)]);
    await expect(client.get('/p', 'TR1', {})).rejects.toBeInstanceOf(KisError);
    expect(calls()).toBe(4);
  });

  it('does not retry on a non-rate-limit API error', async () => {
    const { client, calls } = mk([json({ rt_cd: '1', msg_cd: 'OPSQ0002', msg1: 'bad' }, 200)]);
    await expect(client.get('/p', 'TR1', {})).rejects.toMatchObject({ code: 'OPSQ0002' });
    expect(calls()).toBe(1);
  });
});
