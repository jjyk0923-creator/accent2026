import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { KisClient } from '@/kis/client';
import { KisError } from '@/kis/client';
import { fetchPoolCandidates, fetchNews, fetchCandles, fetchFlow } from '@/kis/endpoints';

const fx = (name: string) =>
  JSON.parse(readFileSync(join(__dirname, '../fixtures/kis', `${name}.json`), 'utf8'));

/** 경로(path)에 포함된 키워드로 픽스처를 골라 돌려주는 가짜 클라이언트. 요청 파라미터도 기록한다. */
function fake(routes: Record<string, string>) {
  const seen: { path: string; trId: string; params: Record<string, string> }[] = [];
  const client: KisClient = {
    async get<T>(path: string, trId: string, params: Record<string, string>) {
      seen.push({ path, trId, params });
      const key = Object.keys(routes).find((k) => path.includes(k));
      if (!key) throw new Error(`no route for ${path}`);
      const body = fx(routes[key]);
      if (body.rt_cd !== '0') throw new KisError(body.msg_cd, body.msg1);
      return body as T;
    },
  };
  return { client, seen };
}

describe('fetchPoolCandidates', () => {
  it('returns the union of both rankings, de-duplicated and sorted by code', async () => {
    const { client } = fake({ 'volume-rank': 'volume-rank', fluctuation: 'fluctuation-rank' });
    const pool = await fetchPoolCandidates(client, { volume: 30, fluctuation: 30 });
    expect(pool).toEqual([
      { code: '000660', name: 'SK하이닉스' },
      { code: '005930', name: '삼성전자' },
      { code: '035720', name: '카카오' },
    ]);
  });

  it('respects the per-ranking top limits', async () => {
    const { client } = fake({ 'volume-rank': 'volume-rank', fluctuation: 'fluctuation-rank' });
    const pool = await fetchPoolCandidates(client, { volume: 1, fluctuation: 1 });
    expect(pool.map((p) => p.code)).toEqual(['000660', '005930']);
  });
});

describe('fetchNews', () => {
  it('normalizes titles and dates', async () => {
    const { client, seen } = fake({ 'news-title': 'news-title' });
    const news = await fetchNews(client, '005930');
    expect(news).toEqual([
      { date: '20261130', title: '삼성전자, 대형 공급 계약 체결' },
      { date: '20261127', title: '삼성전자 3분기 실적 발표' },
    ]);
    expect(seen[0].params.FID_INPUT_ISCD).toBe('005930');
  });
});

describe('fetchCandles', () => {
  it('converts comma numbers, drops empty rows, sorts ascending by date', async () => {
    const { client } = fake({ 'inquire-daily-itemchartprice': 'daily-candles' });
    const candles = await fetchCandles(client, '005930', 25, { today: '20261130' });
    expect(candles.map((c) => c.date)).toEqual(['20261127', '20261130']);
    expect(candles[1]).toEqual({
      date: '20261130', open: 71000, high: 73000, low: 70500, close: 72500, volume: 15000000,
    });
  });
});

describe('fetchFlow', () => {
  it('sorts ascending and keeps only the latest N days', async () => {
    const { client } = fake({ 'inquire-investor': 'investor' });
    const flow = await fetchFlow(client, '005930', 1);
    expect(flow).toEqual([{ date: '20261130', individual: -120000, institution: 60000, foreign: 80000 }]);
  });

  it('propagates KisError when the API reports failure', async () => {
    const { client } = fake({ 'inquire-investor': 'error' });
    await expect(fetchFlow(client, '005930', 5)).rejects.toBeInstanceOf(KisError);
  });
});

describe('schema mismatch detection', () => {
  const inline = (body: object): KisClient => ({ async get<T>() { return { rt_cd: '0', ...body } as T; } });

  it('throws when the response has no list key at all', async () => {
    await expect(fetchNews(inline({}), '005930')).rejects.toMatchObject({ code: 'SCHEMA' });
    await expect(fetchCandles(inline({ output: [] }), '005930', 25)).rejects.toMatchObject({ code: 'SCHEMA' });
  });

  it('throws when rows exist but none have the expected fields', async () => {
    await expect(fetchFlow(inline({ output: [{ foo: '1' }] }), '005930', 5)).rejects.toMatchObject({ code: 'SCHEMA' });
    await expect(fetchNews(inline({ output: [{ foo: '1' }] }), '005930')).rejects.toMatchObject({ code: 'SCHEMA' });
    await expect(fetchPoolCandidates(inline({ output: [{ foo: '1' }] }), { volume: 5, fluctuation: 5 })).rejects.toMatchObject({ code: 'SCHEMA' });
  });

  it('accepts a legitimately empty list', async () => {
    await expect(fetchNews(inline({ output: [] }), '005930')).resolves.toEqual([]);
  });
});
