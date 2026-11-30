import { resolve } from 'node:path';
import { openDb } from '../src/db/db';
import { loadCriteria } from '../src/domain/criteria';
import { createKisClient } from '../src/kis/client';
import { getAccessToken } from '../src/kis/token';
import { runBackfill } from '../src/scan/backfill';

const missing = ['KIS_APP_KEY', 'KIS_APP_SECRET', 'KIS_BASE_URL'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`환경 변수가 없습니다: ${missing.join(', ')} (.env.example을 .env로 복사해 채우세요)`);
  process.exit(1);
}
const baseUrl = process.env.KIS_BASE_URL!;
const appKey = process.env.KIS_APP_KEY!;
const appSecret = process.env.KIS_APP_SECRET!;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '');

const client = createKisClient({
  baseUrl, appKey, appSecret, fetch, sleep,
  minIntervalMs: baseUrl.includes('openapivts') ? 600 : 80,
  getToken: () =>
    getAccessToken({
      baseUrl, appKey, appSecret, fetch, now: () => Math.floor(Date.now() / 1000),
      cachePath: resolve(process.cwd(), 'data/token.json'),
    }),
});
const db = openDb(resolve(process.cwd(), 'data/stock-filter.db'));
const r = await runBackfill({ client, db, criteria: loadCriteria(), today });
console.log(`수익률 채우기: 저장 ${r.saved}건, 아직 기간 미도래/데이터 없음 ${r.skipped}건, 조회 실패 ${r.failed}건`);
if (r.failed > 0 && r.saved + r.skipped === 0) process.exit(1);
