import { isAllowed } from './license';
import { openverseToken, resetOpenverseToken } from './openverseAuth';

export type Kind = 'image' | 'video';
export type Source = 'openverse' | 'commons' | 'pexels';

export interface Item {
  source: Source;
  id: string;
  kind: Kind;
  title: string;
  creator: string;
  license: string;
  licenseUrl: string;
  pageUrl: string;
  thumbUrl: string;
  fileUrl: string;
}

export interface Deps {
  fetch: typeof fetch;
  pexelsKey?: string;
  openverseId?: string;
  openverseSecret?: string;
  // 서버가 중계할 수 있는 최대 파일 크기. 없으면 제한 없음.
  maxBytes?: number;
}

export const USER_AGENT = 'free-media/0.1';

async function getJson(url: string, deps: Deps, headers: Record<string, string> = {}): Promise<any> {
  const res = await deps.fetch(url, {
    headers: { 'User-Agent': USER_AGENT, ...headers },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 429) throw new Error('요청 한도 초과(429). 잠시 후 다시 시도하세요.');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// 키가 없으면 익명으로 요청한다.
async function openverse(path: string, deps: Deps): Promise<any> {
  const { openverseId: id, openverseSecret: secret } = deps;
  const url = `https://api.openverse.org${path}`;
  if (!id && !secret) return getJson(url, deps);
  if (!id || !secret) throw new Error('OPENVERSE_CLIENT_ID와 OPENVERSE_CLIENT_SECRET을 둘 다 넣어야 합니다.');
  const request = async () =>
    getJson(url, deps, { Authorization: `Bearer ${await openverseToken(deps.fetch, id, secret, USER_AGENT)}` });
  try {
    return await request();
  } catch (e) {
    if (!(e instanceof Error) || e.message !== 'HTTP 401') throw e;
    resetOpenverseToken();
    return request();
  }
}

function plain(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function openverseItem(r: any): Item {
  const code = String(r.license ?? '').toLowerCase();
  const license =
    code === 'cc0' ? 'CC0'
    : code === 'pdm' ? 'PDM'
    : code ? `CC ${code.toUpperCase()} ${r.license_version ?? ''}`.trim()
    : '';
  return {
    source: 'openverse', id: String(r.id), kind: 'image',
    title: r.title || '제목 없음', creator: r.creator || '',
    license, licenseUrl: r.license_url || '',
    pageUrl: r.foreign_landing_url || r.url, thumbUrl: r.thumbnail || r.url, fileUrl: r.url,
  };
}

function commonsItem(page: any, kind: Kind): Item | null {
  const info = page.imageinfo?.[0];
  if (!info) return null;
  const meta = info.extmetadata ?? {};
  return {
    source: 'commons', id: String(page.pageid), kind,
    title: String(page.title ?? '').replace(/^File:/, '') || '제목 없음',
    creator: plain(meta.Artist?.value ?? ''),
    license: plain(meta.LicenseShortName?.value ?? ''),
    licenseUrl: meta.LicenseUrl?.value ?? '',
    pageUrl: info.descriptionurl, thumbUrl: info.thumburl || info.url, fileUrl: info.url,
  };
}

const PEXELS_LICENSE = { license: 'Pexels', licenseUrl: 'https://www.pexels.com/license/' };

function pexelsPhoto(p: any): Item {
  return {
    source: 'pexels', id: String(p.id), kind: 'image',
    title: p.alt || '제목 없음', creator: p.photographer || '', ...PEXELS_LICENSE,
    pageUrl: p.url, thumbUrl: p.src.medium, fileUrl: p.src.original,
  };
}

function pexelsVideo(v: any): Item | null {
  const best = (v.video_files ?? [])
    .filter((f: any) => f.file_type === 'video/mp4')
    .sort((a: any, b: any) => (b.width ?? 0) - (a.width ?? 0))[0];
  if (!best) return null;
  return {
    source: 'pexels', id: String(v.id), kind: 'video',
    title: `Pexels 영상 ${v.id}`, creator: v.user?.name || '', ...PEXELS_LICENSE,
    pageUrl: v.url, thumbUrl: v.image, fileUrl: best.link,
  };
}

const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const COMMONS_PARAMS = {
  action: 'query', format: 'json', formatversion: '2',
  prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '400',
};

async function commons(params: Record<string, string>, kind: Kind, deps: Deps): Promise<Item[]> {
  const url = `${COMMONS_API}?${new URLSearchParams({ ...COMMONS_PARAMS, ...params })}`;
  const data = await getJson(url, deps);
  if (data.error) throw new Error(data.error.info ?? data.error.code);
  return (data.query?.pages ?? []).flatMap((p: any) => commonsItem(p, kind) ?? []);
}

function pexels(path: string, deps: Deps): Promise<any> {
  if (!deps.pexelsKey) throw new Error('PEXELS_API_KEY 없음');
  return getJson(`https://api.pexels.com${path}`, deps, { Authorization: deps.pexelsKey });
}

export async function search(q: string, kind: Kind, deps: Deps) {
  const jobs: [Source, () => Promise<Item[]>][] = [
    ['commons', () => commons({
      generator: 'search', gsrnamespace: '6', gsrlimit: '30',
      gsrsearch: `filetype:${kind === 'image' ? 'bitmap|drawing' : 'video'} ${q}`,
    }, kind, deps)],
    ['pexels', async () => {
      const qs = new URLSearchParams({ query: q, per_page: '20' });
      if (kind === 'image') return (await pexels(`/v1/search?${qs}`, deps)).photos.map(pexelsPhoto);
      return (await pexels(`/videos/search?${qs}`, deps)).videos.flatMap((v: any) => pexelsVideo(v) ?? []);
    }],
  ];
  if (kind === 'image') {
    jobs.unshift(['openverse', async () => {
      const qs = new URLSearchParams({ q, license: 'cc0,pdm,by', page_size: '20' });
      return (await openverse(`/v1/images/?${qs}`, deps)).results.map(openverseItem);
    }]);
  }

  const settled = await Promise.allSettled(jobs.map(([, run]) => run()));
  const items: Item[] = [];
  const errors: { source: Source; message: string }[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...r.value.filter((item) => isAllowed(item.license)));
    else errors.push({ source: jobs[i][0], message: r.reason instanceof Error ? r.reason.message : String(r.reason) });
  });
  return { items, errors };
}

export async function lookup(source: Source, id: string, kind: Kind, deps: Deps): Promise<Item | null> {
  if (!/^[A-Za-z0-9-]+$/.test(id)) return null;
  let item: Item | null = null;
  if (source === 'openverse') {
    item = openverseItem(await openverse(`/v1/images/${id}/`, deps));
  } else if (source === 'commons') {
    item = (await commons({ pageids: id }, kind, deps))[0] ?? null;
  } else if (source === 'pexels') {
    item = kind === 'image'
      ? pexelsPhoto(await pexels(`/v1/photos/${id}`, deps))
      : pexelsVideo(await pexels(`/videos/videos/${id}`, deps));
  }
  return item && isAllowed(item.license) ? item : null;
}
