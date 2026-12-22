const TOKEN_URL = 'https://api.openverse.org/v1/auth_tokens/token/';

// 서버 프로세스 메모리에만 보관한다.
let cache: { key: string; token: string; expiresAt: number } | null = null;

export function resetOpenverseToken(): void {
  cache = null;
}

export async function openverseToken(
  fetcher: typeof fetch,
  id: string,
  secret: string,
  userAgent: string,
): Promise<string> {
  const key = JSON.stringify([id, secret]);
  if (cache && cache.key === key && Date.now() < cache.expiresAt) return cache.token;
  const res = await fetcher(TOKEN_URL, {
    method: 'POST',
    headers: { 'User-Agent': userAgent },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Openverse 인증 실패(HTTP ${res.status}). 클라이언트 ID와 시크릿을 확인하세요.`);
  const data = await res.json();
  if (!data.access_token) throw new Error('Openverse 인증 응답에 토큰이 없습니다.');
  // 만료 1분 전부터는 새로 받는다.
  cache = { key, token: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000 };
  return cache.token;
}
