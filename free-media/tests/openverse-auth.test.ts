import { beforeEach, describe, expect, it } from 'vitest';
import { resetOpenverseToken } from '../src/lib/openverseAuth';
import { lookup, search } from '../src/lib/sources';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ov = { id: 'o1', title: 'Cat', url: 'https://img.example/c.jpg', license: 'cc0' };

function fake({ tokenStatus = 200, apiStatus = [] as number[], expiresIn = 36000 } = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let issued = 0;
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith('/auth_tokens/token/')) {
      return json({ access_token: `t${++issued}`, expires_in: expiresIn }, tokenStatus);
    }
    if (url.startsWith('https://api.openverse.org/')) {
      const status = apiStatus.shift() ?? 200;
      return json(url.includes('?q=') ? { results: [ov] } : ov, status);
    }
    return json({}, 500);
  }) as typeof fetch;
  const auth = () => calls
    .filter((c) => c.url.startsWith('https://api.openverse.org/v1/images/'))
    .map((c) => (c.init?.headers as Record<string, string>).Authorization);
  const tokens = () => calls.filter((c) => c.url.endsWith('/auth_tokens/token/'));
  return { f, calls, auth, tokens };
}
const creds = { openverseId: 'id', openverseSecret: 'sec' };
const openverseError = (r: Awaited<ReturnType<typeof search>>) => r.errors.find((e) => e.source === 'openverse')?.message;

beforeEach(resetOpenverseToken);

describe('openverse auth', () => {
  it('stays anonymous without keys', async () => {
    const { f, auth, tokens } = fake();
    await search('cat', 'image', { fetch: f });
    expect(tokens()).toEqual([]);
    expect(auth()).toEqual([undefined]);
  });
  it('gets a token once and reuses it for search and lookup', async () => {
    const { f, auth, tokens } = fake();
    await search('cat', 'image', { fetch: f, ...creds });
    await lookup('openverse', 'o1', 'image', { fetch: f, ...creds });
    expect(tokens()).toHaveLength(1);
    expect(tokens()[0].init?.method).toBe('POST');
    expect(String(tokens()[0].init?.body)).toBe('grant_type=client_credentials&client_id=id&client_secret=sec');
    expect(auth()).toEqual(['Bearer t1', 'Bearer t1']);
  });
  it('renews an expiring token', async () => {
    const { f, auth } = fake({ expiresIn: 30 });
    await search('cat', 'image', { fetch: f, ...creds });
    await search('cat', 'image', { fetch: f, ...creds });
    expect(auth()).toEqual(['Bearer t1', 'Bearer t2']);
  });
  it('retries once with a new token after 401', async () => {
    const { f, auth } = fake({ apiStatus: [401] });
    const r = await search('cat', 'image', { fetch: f, ...creds });
    expect(auth()).toEqual(['Bearer t1', 'Bearer t2']);
    expect(openverseError(r)).toBeUndefined();
  });
  it('does not reuse a token after the keys change', async () => {
    const { f, tokens } = fake();
    await search('cat', 'image', { fetch: f, ...creds });
    await search('cat', 'image', { fetch: f, openverseId: 'id', openverseSecret: 'new' });
    expect(tokens()).toHaveLength(2);
  });
  it('reports bad keys without leaking the secret', async () => {
    const { f } = fake({ tokenStatus: 401 });
    const r = await search('cat', 'image', { fetch: f, ...creds });
    expect(openverseError(r)).toBe('Openverse 인증 실패(HTTP 401). 클라이언트 ID와 시크릿을 확인하세요.');
  });
  it('reports a half-filled key pair', async () => {
    const { f } = fake();
    const r = await search('cat', 'image', { fetch: f, openverseId: 'id' });
    expect(openverseError(r)).toBe('OPENVERSE_CLIENT_ID와 OPENVERSE_CLIENT_SECRET을 둘 다 넣어야 합니다.');
  });
});
