import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type TokenDeps = {
  fetch: typeof fetch;
  now: () => number; // epoch seconds
  cachePath: string;
  baseUrl: string;
  appKey: string;
  appSecret: string;
};

const SAFETY_MARGIN_SEC = 60;

type Cached = { token: string; expiresAt: number; key: string };

function readCache(path: string): Cached | null {
  try {
    const c = JSON.parse(readFileSync(path, 'utf8')) as Cached;
    return typeof c.token === 'string' && typeof c.expiresAt === 'number' ? c : null;
  } catch {
    return null;
  }
}

export async function getAccessToken(deps: TokenDeps): Promise<string> {
  const key = `${deps.baseUrl}|${deps.appKey}`; // 모의/실전 전환 시 다른 서버의 토큰을 재사용하지 않기 위함
  const cached = readCache(deps.cachePath);
  if (cached && cached.key === key && cached.expiresAt - SAFETY_MARGIN_SEC > deps.now()) return cached.token;

  const res = await deps.fetch(`${deps.baseUrl}/oauth2/tokenP`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      appkey: deps.appKey,
      appsecret: deps.appSecret,
    }),
  });
  let body: { access_token?: string; expires_in?: number } = {};
  try { body = JSON.parse(await res.text()); } catch { /* 아래에서 상태 코드로 보고 */ }
  if (!res.ok || !body.access_token) {
    throw new Error(`KIS 토큰 발급 실패 (HTTP ${res.status})`);
  }
  const fresh: Cached = { token: body.access_token, expiresAt: deps.now() + (body.expires_in ?? 86400), key };
  mkdirSync(dirname(deps.cachePath), { recursive: true });
  writeFileSync(deps.cachePath, JSON.stringify(fresh), { mode: 0o600 });
  return fresh.token;
}
