import { describe, it, expect } from 'vitest';
import type { KisClient } from '@/kis/client';
import { openDb, type StockResult } from '@/db/db';
import { loadCriteria } from '@/domain/criteria';
import { runBackfill } from '@/scan/backfill';

const criteria = { ...loadCriteria(), backfill: { horizonsDays: [5] } };
const g = { pass: true, reason: 'r', metrics: {} };
const passedStock: StockResult = {
  code: '000001', name: '가', passNews: true, passChart: true, passFlow: true, passed: true,
  news: g, chart: g, flow: g, scenario: 's', error: null,
};

const bar = (d: string, close: number) => ({
  stck_bsop_date: d, stck_oprc: String(close), stck_hgpr: String(close), stck_lwpr: String(close),
  stck_clpr: String(close), acml_vol: '10',
});

const clientWith = (closes: [string, number][], fail = false): KisClient => ({
  async get<T>() {
    if (fail) throw new Error('조회 실패');
    return { rt_cd: '0', msg_cd: 'x', msg1: 'ok', output2: closes.map(([d, c]) => bar(d, c)) } as T;
  },
});

const seed = () => {
  const db = openDb(':memory:');
  db.saveScan('20261120', { status: 'ok', errorCount: 0, note: '' }, [passedStock]);
  return db;
};

describe('runBackfill', () => {
  it('saves the percent return N trading days after the selection day', async () => {
    const db = seed();
    const client = clientWith([
      ['20261120', 100], ['20261123', 101], ['20261124', 102], ['20261125', 103], ['20261126', 104], ['20261127', 110],
    ]);
    const r = await runBackfill({ client, db, criteria, today: '20261130' });
    expect(r).toEqual({ saved: 1, skipped: 0, failed: 0 });
    expect(db.listReturns()).toEqual([{ date: '20261120', code: '000001', name: '가', horizonDays: 5, returnPct: 10 }]);
  });

  it('does not invent a value when the N-th day has not happened yet', async () => {
    const db = seed();
    const client = clientWith([['20261120', 100], ['20261123', 101], ['20261124', 102]]);
    const r = await runBackfill({ client, db, criteria, today: '20261125' });
    expect(r).toEqual({ saved: 0, skipped: 1, failed: 0 });
    expect(db.listReturns()).toEqual([]);
  });

  it('reports a failed candle fetch as failed, not as not-yet-due', async () => {
    const db = seed();
    const r = await runBackfill({ client: clientWith([], true), db, criteria, today: '20261130' });
    expect(r).toEqual({ saved: 0, skipped: 0, failed: 1 });
  });
});
