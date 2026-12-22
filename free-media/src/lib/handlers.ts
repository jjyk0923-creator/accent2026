import { lookup, search, USER_AGENT, type Deps, type Kind, type Source } from './sources';

const fail = (status: number, error: string) => Response.json({ error }, { status });
const isKind = (v: string | null): v is Kind => v === 'image' || v === 'video';
const isSource = (v: string | null): v is Source => v === 'openverse' || v === 'commons' || v === 'pexels';

export async function handleSearch(url: URL, deps: Deps): Promise<Response> {
  const q = url.searchParams.get('q')?.trim();
  const kind = url.searchParams.get('kind');
  if (!q || q.length > 200 || !isKind(kind)) return fail(400, '검색어와 종류(image, video)가 필요합니다.');
  return Response.json(await search(q, kind, deps));
}

// 내부망 주소로 요청이 나가지 않게, https + 도메인 이름만 허용한다.
export function isPublicHttps(value: string): boolean {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return false;
  }
  const host = u.hostname.replace(/\.$/, '');
  return (
    u.protocol === 'https:' &&
    host.includes('.') &&
    !host.startsWith('[') &&
    !/^[\d.]+$/.test(host) &&
    !/\.(localhost|local|internal|lan|home\.arpa)$/.test(host)
  );
}

async function fetchFile(start: string, deps: Deps): Promise<{ res: Response; finalUrl: string }> {
  let next = start;
  for (let hop = 0; hop < 4; hop++) {
    if (!isPublicHttps(next)) throw new Error('허용되지 않는 파일 주소');
    const res = await deps.fetch(next, { redirect: 'manual', headers: { 'User-Agent': USER_AGENT, 'Accept-Encoding': 'identity' } });
    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) return { res, finalUrl: next };
    next = new URL(location, next).href;
  }
  throw new Error('리다이렉트가 너무 많음');
}

// 크기를 알리지 않는 서버도 있어 직접 읽어 본다. 한도를 넘으면 null.
async function readUpTo(res: Response, maxBytes: number): Promise<Blob | null> {
  if (Number(res.headers.get('content-length') ?? 0) > maxBytes || !res.body) {
    await res.body?.cancel();
    return null;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(chunks);
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(new Uint8Array(value));
  }
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg',
  'image/tiff': 'tif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'application/ogg': 'ogv',
};

export async function handleDownload(url: URL, deps: Deps): Promise<Response> {
  const source = url.searchParams.get('source');
  const id = url.searchParams.get('id');
  const kind = url.searchParams.get('kind');
  if (!isSource(source) || !id || !isKind(kind)) return fail(400, '잘못된 요청입니다.');
  try {
    const item = await lookup(source, id, kind, deps);
    if (!item) return fail(404, '파일을 찾을 수 없거나 허용되지 않는 라이선스입니다.');
    const { res, finalUrl } = await fetchFile(item.fileUrl, deps);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
    const ext = EXT[type];
    if (!ext) throw new Error('이미지·영상 파일이 아님');
    let body: BodyInit | null = res.body;
    if (deps.maxBytes) {
      body = await readUpTo(res, deps.maxBytes);
      if (!body) return new Response(null, { status: 302, headers: { Location: finalUrl } });
    }
    const stem = item.title.replace(/\.[A-Za-z0-9]{2,4}$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 80);
    const headers = new Headers({
      'Content-Type': type,
      'Content-Disposition': `attachment; filename="${source}-${id}.${ext}"; filename*=UTF-8''${encodeURIComponent(`${stem.toWellFormed()}.${ext}`)}`,
      'X-Content-Type-Options': 'nosniff',
    });
    return new Response(body, { headers });
  } catch (e) {
    return fail(502, `다운로드 실패: ${e instanceof Error ? e.message : e}`);
  }
}
