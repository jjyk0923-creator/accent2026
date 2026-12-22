import { describe, expect, it } from 'vitest';
import { handleDownload, handleSearch, isPublicHttps } from '../src/lib/handlers';

const at = (path: string) => new URL(`http://localhost${path}`);
const item = (fileUrl: string) => ({ id: 'o1', title: '고양이/사진', url: fileUrl, license: 'cc0' });

function fake(fileUrl: string, file: (url: string) => Response) {
  const calls: string[] = [];
  const f = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.startsWith('https://api.openverse.org/')) return new Response(JSON.stringify(item(fileUrl)));
    return file(url);
  }) as typeof fetch;
  return { f, calls };
}
const dl = '/api/download?source=openverse&id=o1&kind=image';
const jpg = () => new Response('bytes', { headers: { 'content-type': 'image/jpeg' } });

describe('handleSearch', () => {
  it.each(['/api/search?q=&kind=image', '/api/search?q=cat&kind=audio', '/api/search?kind=image'])('rejects %s', async (p) => {
    expect((await handleSearch(at(p), { fetch })).status).toBe(400);
  });
});

describe('isPublicHttps', () => {
  it.each(['http://a.com/x', 'https://localhost/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://2130706433/x', 'https://nas.local/x', 'https://localhost./x', 'file:///etc/passwd'])(
    'blocks %s', (u) => expect(isPublicHttps(u)).toBe(false));
  it('allows a public host', () => expect(isPublicHttps('https://upload.wikimedia.org/a.jpg')).toBe(true));
});

describe('handleDownload', () => {
  it('streams the file as an attachment with a safe name', async () => {
    const { f } = fake('https://img.example/c.jpg', jpg);
    const res = await handleDownload(at(dl), { fetch: f });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('bytes');
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="openverse-o1.jpg"; filename*=UTF-8''${encodeURIComponent('고양이_사진.jpg')}`);
  });
  it('refuses a redirect to an internal address', async () => {
    const { f, calls } = fake('https://img.example/c.jpg', () => new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/secret' } }));
    expect((await handleDownload(at(dl), { fetch: f })).status).toBe(502);
    expect(calls).not.toContain('https://127.0.0.1/secret');
  });
  it('refuses non-media responses', async () => {
    const { f } = fake('https://img.example/c.jpg', () => new Response('<html>', { headers: { 'content-type': 'text/html' } }));
    expect((await handleDownload(at(dl), { fetch: f })).status).toBe(502);
  });
  it('ignores a url parameter and needs a valid source', async () => {
    expect((await handleDownload(at('/api/download?url=https://x.com/a'), { fetch })).status).toBe(400);
  });
});

describe('large files on a size-limited host', () => {
  const big = (headers: Record<string, string>) => () => new Response('bytes', { headers: { 'content-type': 'image/jpeg', ...headers } });
  it.each([['with a declared size over the limit', { 'content-length': '200' }], ['of unknown size that turns out too big', {}]] as [string, Record<string, string>][])(
    'redirects a file %s to the source', async (_, headers) => {
      const { f } = fake('https://img.example/c.jpg', big(headers));
      const res = await handleDownload(at(dl), { fetch: f, maxBytes: 4 });
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('https://img.example/c.jpg');
    });
  it('saves a small file of unknown size', async () => {
    const { f } = fake('https://img.example/c.jpg', big({}));
    const res = await handleDownload(at(dl), { fetch: f, maxBytes: 100 });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('bytes');
  });
  it('streams a file under the limit', async () => {
    const { f } = fake('https://img.example/c.jpg', big({ 'content-length': '5' }));
    expect((await handleDownload(at(dl), { fetch: f, maxBytes: 100 })).status).toBe(200);
  });
});
