export const MIN_PASSWORD_LENGTH = 12;

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

function passwordFrom(header: string | null): string | null {
  const match = header?.match(/^Basic (.+)$/i);
  if (!match) return null;
  try {
    const bytes = Uint8Array.from(atob(match[1]), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    const colon = decoded.indexOf(':');
    return colon < 0 ? null : decoded.slice(colon + 1);
  } catch {
    return null;
  }
}

// 통과하면 null, 아니면 돌려줄 응답.
export async function checkAccess(
  header: string | null,
  { password, production }: { password?: string; production: boolean },
): Promise<Response | null> {
  if (!password && !production) return null;
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return new Response(`잠겨 있습니다. APP_PASSWORD 환경 변수를 ${MIN_PASSWORD_LENGTH}자 이상으로 설정하세요.`, {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  const given = passwordFrom(header);
  if (given !== null) {
    const [a, b] = await Promise.all([digest(given), digest(password)]);
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    if (diff === 0) return null;
  }
  return new Response('비밀번호가 필요합니다.', {
    status: 401,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'WWW-Authenticate': 'Basic realm="free-media", charset="UTF-8"',
    },
  });
}
