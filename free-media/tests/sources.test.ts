import { describe, expect, it } from 'vitest';
import { attribution, isAllowed } from '../src/lib/license';
import { lookup, search } from '../src/lib/sources';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const ov = { id: 'o1', title: 'Cat', url: 'https://img.example/c.jpg', thumbnail: 'https://api.openverse.org/t',
  creator: 'Kim', license: 'by', license_version: '4.0', license_url: 'https://cc/by', foreign_landing_url: 'https://page' };
const commonsPage = (short: string, id = 1) => ({ pageid: id, title: 'File:Dog.jpg', imageinfo: [{
  url: 'https://upload.wikimedia.org/dog.jpg', thumburl: 'https://upload.wikimedia.org/t.jpg',
  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Dog.jpg',
  extmetadata: { LicenseShortName: { value: short }, Artist: { value: '<a href="x">Lee &amp; Park</a>' } } }] });

function fake(over: Record<string, () => Response> = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const host = new URL(url).hostname;
    if (over[host]) return over[host]();
    if (host === 'api.openverse.org') return json({ results: [ov, { ...ov, id: 'o2', license: 'by-sa' }] });
    if (host === 'commons.wikimedia.org') return json({ query: { pages: [commonsPage('CC0'), commonsPage('CC BY-SA 4.0', 2)] } });
    if (url.includes('/videos/')) return json({ videos: [{ id: 7, url: 'https://pexels/v', image: 'https://i', user: { name: 'Choi' },
      video_files: [{ link: 'https://v/small.mp4', width: 640, file_type: 'video/mp4' }, { link: 'https://v/hd.mp4', width: 1920, file_type: 'video/mp4' }] }] });
    return json({ photos: [{ id: 5, url: 'https://pexels/p', photographer: 'Jung', alt: '', src: { original: 'https://p/o.jpg', medium: 'https://p/m.jpg' } }] });
  }) as typeof fetch;
  return { f, calls };
}

describe('license', () => {
  it.each(['CC0', 'Public domain', 'PDM', 'CC BY 4.0', 'CC BY 3.0 us', 'Pexels'])('allows %s', (l) => expect(isAllowed(l)).toBe(true));
  it.each(['CC BY-SA 4.0', 'CC BY-NC 2.0', 'CC BY-ND 4.0', 'GFDL', 'Fair use', ''])('rejects %s', (l) => expect(isAllowed(l)).toBe(false));
  it('builds attribution text', () => {
    expect(attribution({ title: 'Cat', creator: 'Kim', license: 'CC BY 4.0', licenseUrl: 'https://cc/by', pageUrl: 'https://page' }))
      .toBe('"Cat" by Kim, CC BY 4.0 (https://cc/by), https://page');
  });
});

describe('search', () => {
  it('merges image sources and drops disallowed licenses', async () => {
    const { f, calls } = fake();
    const r = await search('cat', 'image', { fetch: f, pexelsKey: 'k' });
    expect(r.errors).toEqual([]);
    expect(r.items.map((i) => `${i.source}:${i.id}`).sort()).toEqual(['commons:1', 'openverse:o1', 'pexels:5']);
    expect(r.items.find((i) => i.source === 'commons')).toMatchObject({ creator: 'Lee & Park', title: 'Dog.jpg' });
    expect(calls.find((c) => c.url.includes('api.pexels.com'))!.init!.headers).toMatchObject({ Authorization: 'k' });
  });
  it('searches videos without openverse and picks the widest mp4', async () => {
    const { f, calls } = fake();
    const r = await search('cat', 'video', { fetch: f, pexelsKey: 'k' });
    expect(calls.some((c) => c.url.includes('openverse'))).toBe(false);
    expect(r.items.find((i) => i.source === 'pexels')!.fileUrl).toBe('https://v/hd.mp4');
  });
  it('keeps other results when one source fails and reports a missing key', async () => {
    const { f } = fake({ 'api.openverse.org': () => json({}, 500) });
    const r = await search('cat', 'image', { fetch: f });
    expect(r.items.map((i) => i.source)).toEqual(['commons']);
    expect(r.errors).toEqual([{ source: 'openverse', message: 'HTTP 500' }, { source: 'pexels', message: 'PEXELS_API_KEY 없음' }]);
  });
});

describe('lookup', () => {
  it('refetches one item by id and rejects disallowed licenses', async () => {
    const ok = fake({ 'api.openverse.org': () => json(ov) });
    expect(await lookup('openverse', 'o1', 'image', { fetch: ok.f })).toMatchObject({ fileUrl: 'https://img.example/c.jpg' });
    const bad = fake({ 'api.openverse.org': () => json({ ...ov, license: 'by-nc' }) });
    expect(await lookup('openverse', 'o1', 'image', { fetch: bad.f })).toBeNull();
  });
  it('rejects ids that could change the request path', async () => {
    const { f, calls } = fake();
    expect(await lookup('openverse', '../x', 'image', { fetch: f })).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe('rate limit', () => {
  it('explains a 429 in plain Korean', async () => {
    const { f } = fake({ 'api.openverse.org': () => json({}, 429) });
    const r = await search('cat', 'image', { fetch: f, pexelsKey: 'k' });
    expect(r.errors).toEqual([{ source: 'openverse', message: '요청 한도 초과(429). 잠시 후 다시 시도하세요.' }]);
  });
});
