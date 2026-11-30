import { describe, it, expect } from 'vitest';
import { openDb, type StockResult } from '@/db/db';
import type { GateResult } from '@/domain/types';

const gate = (pass: boolean, reason = 'r', metrics: GateResult['metrics'] = {}): GateResult => ({ pass, reason, metrics });
const result = (code: string, passed: boolean, error: string | null = null): StockResult => ({
  code, name: `종목${code}`, passNews: passed, passChart: passed, passFlow: passed, passed,
  news: gate(passed, '뉴스', { newsDate: '20261126' }), chart: gate(passed, '차트', { volumeRatio: 2 }), flow: gate(passed, '수급'),
  scenario: passed ? '서술' : null, error,
});

describe('Db', () => {
  it('round-trips results including gate JSON, passed first', () => {
    const db = openDb(':memory:');
    db.saveScan('20261130', { status: 'ok', errorCount: 0, note: '' }, [result('000002', false), result('000001', true)]);
    const rows = db.listResults('20261130');
    expect(rows.map((r) => r.code)).toEqual(['000001', '000002']);
    expect(rows[0]).toEqual(result('000001', true));
    expect(db.getResult('20261130', '000001')?.chart.metrics.volumeRatio).toBe(2);
    expect(db.getResult('20261130', '999999')).toBeUndefined();
  });

  it('replaces rather than duplicates when the same date is scanned twice', () => {
    const db = openDb(':memory:');
    db.saveScan('20261130', { status: 'ok', errorCount: 0, note: '' }, [result('000001', true), result('000002', true)]);
    db.saveScan('20261130', { status: 'ok', errorCount: 0, note: '' }, [result('000001', true)]);
    expect(db.listResults('20261130')).toHaveLength(1);
    expect(db.listDates()).toHaveLength(1);
  });

  it('lists dates newest first with status, error and passed counts', () => {
    const db = openDb(':memory:');
    db.saveScan('20261127', { status: 'ok', errorCount: 0, note: '' }, [result('000001', true)]);
    db.saveScan('20261130', { status: 'partial', errorCount: 2, note: 'x' }, [result('000001', true), result('000002', false, '조회 실패')]);
    expect(db.listDates()).toEqual([
      { date: '20261130', status: 'partial', errorCount: 2, passedCount: 1, note: 'x' },
      { date: '20261127', status: 'ok', errorCount: 0, passedCount: 1, note: '' },
    ]);
  });

  it('excludes already-saved horizons from pending returns and lists saved returns with names', () => {
    const db = openDb(':memory:');
    db.saveScan('20261120', { status: 'ok', errorCount: 0, note: '' }, [result('000001', true), result('000002', false)]);
    db.saveReturn('20261120', '000001', 1, 105, 5);
    const pending = db.listPendingReturns([1, 5], '20261130');
    expect(pending).toEqual([{ date: '20261120', code: '000001', horizonDays: 5 }]);
    expect(db.listReturns()).toEqual([{ date: '20261120', code: '000001', name: '종목000001', horizonDays: 1, returnPct: 5 }]);
  });

  it('re-scanning a date clears that date\'s saved returns', () => {
    const db = openDb(':memory:');
    db.saveScan('20261120', { status: 'ok', errorCount: 0, note: '' }, [result('000001', true)]);
    db.saveReturn('20261120', '000001', 1, 105, 5);
    db.saveScan('20261120', { status: 'ok', errorCount: 0, note: '' }, [result('000001', true)]);
    expect(db.listReturns()).toEqual([]);
  });
});
