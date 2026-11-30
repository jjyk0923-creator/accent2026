import { describe, it, expect } from 'vitest';
import type { KisClient } from '@/kis/client';
import { openDb } from '@/db/db';
import { loadCriteria } from '@/domain/criteria';
import { runScan } from '@/scan/scan';

const TODAY = '20261130';
const criteria = loadCriteria();

const rows = (n: number, f: (i: number) => Record<string, string>) => Array.from({ length: n }, (_, i) => f(i));

/** 20일 평균 거래량 100, 기사일(20261127) 종가 100, 오늘 종가 105/거래량 200 */
const goodCandles = () => [
  ...rows(20, (i) => ({
    stck_bsop_date: `202610${String(i + 1).padStart(2, '0')}`, stck_oprc: '100', stck_hgpr: '100',
    stck_lwpr: '100', stck_clpr: '100', acml_vol: '100',
  })),
  { stck_bsop_date: '20261127', stck_oprc: '100', stck_hgpr: '100', stck_lwpr: '100', stck_clpr: '100', acml_vol: '100' },
  { stck_bsop_date: '20261130', stck_oprc: '105', stck_hgpr: '105', stck_lwpr: '105', stck_clpr: '105', acml_vol: '200' },
];
const goodFlow = () =>
  ['20261124', '20261125', '20261126', '20261127', '20261130'].map((d) => ({
    stck_bsop_date: d, prsn_ntby_qty: '-10', frgn_ntby_qty: '5', orgn_ntby_qty: '5',
  }));

type Opts = { emptyPool?: boolean; pool?: { code: string; name: string }[]; noNews?: string[]; throwCandles?: string[]; poolThrows?: boolean; allThrow?: boolean };

function fakeClient(o: Opts = {}): KisClient {
  const pool = o.emptyPool ? [] : o.pool ?? [{ code: '000001', name: '가' }, { code: '000002', name: '나' }];
  return {
    async get<T>(path: string, _tr: string, params: Record<string, string>) {
      const code = params.FID_INPUT_ISCD;
      const ok = (extra: object) => ({ rt_cd: '0', msg_cd: 'MCA00000', msg1: 'ok', ...extra }) as T;
      if (o.allThrow && !path.includes('rank') && !path.includes('fluctuation')) throw new Error('boom');
      if (path.includes('volume-rank')) {
        if (o.poolThrows) throw new Error('토큰 발급 실패');
        return ok({ output: pool.map((p) => ({ mksc_shrn_iscd: p.code, hts_kor_isnm: p.name, acml_vol: '1' })) });
      }
      if (path.includes('fluctuation')) return ok({ output: [] });
      if (path.includes('news-title')) {
        return ok({ output: o.noNews?.includes(code) ? [] : [{ data_dt: '20261127', data_tm: '0900', hts_pbnt_titl_cntt: '대형 공급 계약' }] });
      }
      if (path.includes('daily-itemchartprice')) {
        if (o.throwCandles?.includes(code)) throw new Error('일봉 조회 실패');
        return ok({ output2: goodCandles() });
      }
      if (path.includes('inquire-investor')) return ok({ output: goodFlow() });
      throw new Error(`unexpected path ${path}`);
    },
  };
}

const run = (o: Opts = {}, db = openDb(':memory:')) =>
  runScan({ client: fakeClient(o), db, criteria, today: TODAY, log: () => {} }).then((r) => ({ r, db }));

describe('runScan', () => {
  it('stores passed and rejected stocks and skips later gates after a rejection', async () => {
    const { r, db } = await run({ noNews: ['000002'] });
    expect(r).toMatchObject({ status: 'ok', errorCount: 0, passed: 1 });
    const a = db.getResult(TODAY, '000001')!;
    expect(a.passed).toBe(true);
    expect(a.scenario).toBeTruthy();
    const b = db.getResult(TODAY, '000002')!;
    expect(b).toMatchObject({ passed: false, passNews: false, passChart: false, passFlow: false });
    expect(b.news.reason).toContain('기사 없음');
    expect(b.chart.reason).toContain('평가 안 함');
  });

  it('records a per-stock failure, marks the run partial and keeps going', async () => {
    const { r, db } = await run({ throwCandles: ['000002'] });
    expect(r).toMatchObject({ status: 'partial', errorCount: 1, passed: 1 });
    expect(db.getResult(TODAY, '000002')?.error).toContain('일봉 조회 실패');
    expect(db.getResult(TODAY, '000001')?.passed).toBe(true);
    expect(db.listDates()[0]).toMatchObject({ status: 'partial', errorCount: 1 });
  });

  it('marks the run failed when every stock errors', async () => {
    const { r } = await run({ allThrow: true });
    expect(r.status).toBe('failed');
    expect(r.errorCount).toBe(2);
  });

  it('saves a failed run when the candidate pool cannot be fetched', async () => {
    const { r, db } = await run({ poolThrows: true });
    expect(r).toMatchObject({ status: 'failed', passed: 0 });
    expect(db.listResults(TODAY)).toEqual([]);
    expect(db.listDates()[0]).toMatchObject({ date: TODAY, status: 'failed' });
  });

  it('is idempotent when the same day is scanned twice', async () => {
    const db = openDb(':memory:');
    await run({}, db);
    await run({}, db);
    expect(db.listResults(TODAY)).toHaveLength(2);
    expect(db.listDates()).toHaveLength(1);
  });
});

describe('runScan failure visibility', () => {
  it('treats an empty candidate pool as a failed run, not "no candidates"', async () => {
    const { r, db } = await run({ emptyPool: true });
    expect(r.status).toBe('failed');
    expect(db.listDates()[0].status).toBe('failed');
  });

  it('keeps the failure reason on the run so the UI can show it', async () => {
    const { db } = await run({ poolThrows: true });
    expect(db.listDates()[0].note).toContain('토큰 발급 실패');
  });

  it('does not overwrite a good scan of the same day with a failed re-run', async () => {
    const db = openDb(':memory:');
    await run({}, db);
    const { r } = await run({ poolThrows: true }, db);
    expect(r.status).toBe('failed');
    expect(db.listResults(TODAY)).toHaveLength(2);
    expect(db.listDates()[0].status).toBe('ok');
  });

  it('also keeps the good scan when a re-run fails on every stock', async () => {
    const db = openDb(':memory:');
    await run({}, db);
    const { r } = await run({ allThrow: true }, db);
    expect(r.status).toBe('failed');
    expect(db.listResults(TODAY).filter((x) => x.passed)).toHaveLength(2);
  });
});
