export class KisError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'KisError';
  }
}

export type KisClient = {
  get<T>(path: string, trId: string, params: Record<string, string>): Promise<T>;
};

export type KisClientDeps = {
  baseUrl: string;
  appKey: string;
  appSecret: string;
  fetch: typeof fetch;
  getToken: () => Promise<string>;
  sleep: (ms: number) => Promise<void>;
  minIntervalMs: number;
};

const RATE_LIMIT_CODE = 'EGW00201'; // 초당 거래건수 초과 (미검증, docs/kis-api-notes.md)
const MAX_RETRIES = 3;

export function createKisClient(deps: KisClientDeps): KisClient {
  let first = true;

  async function once(path: string, trId: string, params: Record<string, string>) {
    if (!first) await deps.sleep(deps.minIntervalMs);
    first = false;
    const token = await deps.getToken();
    const url = `${deps.baseUrl}${path}?${new URLSearchParams(params).toString()}`;
    const res = await deps.fetch(url, {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        authorization: `Bearer ${token}`,
        appkey: deps.appKey,
        appsecret: deps.appSecret,
        tr_id: trId,
        custtype: 'P',
      },
    });
    const text = await res.text();
    let body: Record<string, unknown> = {};
    try { body = JSON.parse(text); } catch { /* handled below */ }
    return { status: res.status, body };
  }

  return {
    async get<T>(path: string, trId: string, params: Record<string, string>): Promise<T> {
      for (let attempt = 0; ; attempt++) {
        const { status, body } = await once(path, trId, params);
        const code = String(body.msg_cd ?? '');
        const msg = String(body.msg1 ?? `HTTP ${status}`);
        if (body.rt_cd === '0' && status < 400) return body as T;
        if (code === RATE_LIMIT_CODE || status === 429) {
          if (attempt >= MAX_RETRIES) throw new KisError(code || 'RATE_LIMIT', `호출 제한: ${msg}`);
          await deps.sleep(deps.minIntervalMs * 2 ** (attempt + 1));
          continue;
        }
        throw new KisError(code || `HTTP_${status}`, msg);
      }
    },
  };
}
