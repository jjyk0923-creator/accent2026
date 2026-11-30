import { describe, it, expect } from 'vitest';
import { loadCriteria } from '@/domain/criteria';
import { judgeNews, judgeChart, judgeFlow } from '@/domain/gates';
import type { Candle, FlowDay } from '@/domain/types';

const c = loadCriteria();

describe('judgeNews', () => {
  const today = '20261130';
  it('passes on a recent good-keyword article and returns its date', () => {
    const r = judgeNews(
      [{ date: '20261129', title: '대형 공급 계약 체결' }, { date: '20261130', title: '수주 공시' }],
      c.news, today,
    );
    expect(r.pass).toBe(true);
    expect(r.newsDate).toBe('20261129');
  });

  it('fails with "기사 없음" when there is no news at all', () => {
    const r = judgeNews([], c.news, today);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('기사 없음');
  });

  it('ignores articles older than the lookback window', () => {
    const r = judgeNews([{ date: '20261120', title: '대형 수주' }], c.news, today);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('기사 없음');
  });

  it('fails when recent news has no good keyword', () => {
    const r = judgeNews([{ date: '20261130', title: '3분기 실적 발표' }], c.news, today);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('호재');
  });

  it('fails when good and bad keywords appear together (bad wins)', () => {
    const r = judgeNews([{ date: '20261130', title: '삼성 대형 수주 계약 해지' }], c.news, today);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('해지');
  });

  it('is pure: same input gives deep-equal output', () => {
    const input = [{ date: '20261130', title: '수주' }];
    expect(judgeNews(input, c.news, today)).toEqual(judgeNews(input, c.news, today));
  });
});

const candle = (date: string, close: number, volume: number): Candle =>
  ({ date, open: close, high: close, low: close, close, volume });

/** 20일치 평균 거래량 100인 일봉 + 마지막 2개(기사일, 최신) */
function series(lastVolume: number, lastClose: number, newsClose = 100): Candle[] {
  const base = Array.from({ length: 20 }, (_, i) => candle(`202610${String(i + 1).padStart(2, '0')}`, 100, 100));
  return [...base, candle('20261126', newsClose, 100), candle('20261130', lastClose, lastVolume)];
}

describe('judgeChart', () => {
  it('passes when closes hold above the news-day close and volume surges', () => {
    const r = judgeChart(series(200, 105), '20261126', c.chart);
    expect(r.pass).toBe(true);
    expect(r.metrics.volumeRatio).toBe(2);
    expect(r.metrics.returnSinceNewsPct).toBe(5);
  });

  it('fails when a close after the news day dips below the news-day close', () => {
    const r = judgeChart(series(200, 95), '20261126', c.chart);
    expect(r.pass).toBe(false);
  });

  it('fails when the volume ratio is below the minimum', () => {
    const r = judgeChart(series(120, 105), '20261126', c.chart);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('거래량');
  });

  it('uses the first trading day on/after a weekend news date', () => {
    const r = judgeChart(series(200, 105), '20261124', c.chart); // 기사일이 일봉에 없는 날
    expect(r.pass).toBe(true);
  });

  it.each([[0], [19]])('does not throw with %i candles and reports 데이터 부족', (n) => {
    const few = series(200, 105).slice(0, n);
    const r = judgeChart(few, '20261126', c.chart);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('데이터 부족');
  });
});

const day = (date: string, individual: number, institution: number, foreign: number): FlowDay =>
  ({ date, individual, institution, foreign });

describe('judgeFlow', () => {
  const five = (ind: number, inst: number, frgn: number) =>
    ['20261124', '20261125', '20261126', '20261127', '20261130'].map((d) => day(d, ind, inst, frgn));

  it('passes when institution+foreign are net buyers and individuals net sellers', () => {
    const r = judgeFlow(five(-10, 5, 5), c.flow);
    expect(r.pass).toBe(true);
    expect(r.metrics).toMatchObject({ institution: 25, foreign: 25, individual: -50 });
  });

  it('fails when individuals are net buyers too', () => {
    expect(judgeFlow(five(10, 5, 5), c.flow).pass).toBe(false);
  });

  it('fails when institution+foreign sum is exactly zero', () => {
    expect(judgeFlow(five(-10, 5, -5), c.flow).pass).toBe(false);
  });

  it('fails with 데이터 부족 when fewer days than required', () => {
    const r = judgeFlow(five(-10, 5, 5).slice(0, 3), c.flow);
    expect(r.pass).toBe(false);
    expect(r.reason).toContain('데이터 부족');
  });
});
