import type { Criteria } from './criteria';
import type { Candle, FlowDay, GateResult, NewsItem } from './types';
import { daysBefore } from './dates';

const round2 = (n: number) => Math.round(n * 100) / 100;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function judgeNews(
  news: NewsItem[],
  criteria: Criteria['news'],
  today: string,
): GateResult & { newsDate?: string } {
  const from = daysBefore(today, criteria.lookbackDays);
  const recent = news.filter((n) => n.date >= from && n.date <= today);
  if (recent.length === 0) {
    return { pass: false, reason: `최근 ${criteria.lookbackDays}일 내 기사 없음`, metrics: { articles: 0 } };
  }
  for (const n of recent) {
    const bad = criteria.badKeywords.find((k) => n.title.includes(k));
    if (bad) {
      return { pass: false, reason: `악재 키워드 "${bad}" 포함: ${n.title}`, metrics: { articles: recent.length } };
    }
  }
  const good = recent
    .filter((n) => criteria.goodKeywords.some((k) => n.title.includes(k)))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (good.length === 0) {
    return { pass: false, reason: '호재 키워드가 있는 기사가 없음', metrics: { articles: recent.length } };
  }
  return {
    pass: true,
    reason: `호재 기사 ${good.length}건: ${good[0].title}`,
    metrics: { articles: recent.length, goodArticles: good.length, newsDate: good[0].date },
    newsDate: good[0].date,
  };
}

export function judgeChart(candles: Candle[], newsDate: string, criteria: Criteria['chart']): GateResult {
  const need = criteria.volumeAvgDays + 1;
  if (candles.length < need) {
    return { pass: false, reason: `일봉 데이터 부족 (${candles.length}/${need}개)`, metrics: { candles: candles.length } };
  }
  const start = candles.findIndex((c) => c.date >= newsDate);
  if (start < 0) {
    return { pass: false, reason: '기사일 이후 일봉이 없음', metrics: { candles: candles.length } };
  }
  const baseClose = candles[start].close;
  const floor = baseClose * (1 - criteria.closeTolerancePct / 100);
  const after = candles.slice(start);
  const last = candles[candles.length - 1];
  const prior = candles.slice(-1 - criteria.volumeAvgDays, -1);
  const avgVol = sum(prior.map((c) => c.volume)) / prior.length;
  const volumeRatio = avgVol > 0 ? round2(last.volume / avgVol) : 0;
  const returnSinceNewsPct = round2((last.close / baseClose - 1) * 100);
  const metrics = { volumeRatio, returnSinceNewsPct };

  if (after.some((c) => c.close < floor)) {
    return { pass: false, reason: '기사일 이후 종가가 기사일 종가 아래로 내려감', metrics };
  }
  if (volumeRatio < criteria.volumeRatioMin) {
    return { pass: false, reason: `거래량 비율 ${volumeRatio}배 < 기준 ${criteria.volumeRatioMin}배`, metrics };
  }
  return { pass: true, reason: `종가 유지, 거래량 ${volumeRatio}배, 기사 이후 ${returnSinceNewsPct}%`, metrics };
}

export function judgeFlow(flow: FlowDay[], criteria: Criteria['flow']): GateResult {
  if (flow.length < criteria.days) {
    return { pass: false, reason: `수급 데이터 부족 (${flow.length}/${criteria.days}일)`, metrics: { days: flow.length } };
  }
  const recent = flow.slice(-criteria.days);
  const institution = sum(recent.map((d) => d.institution));
  const foreign = sum(recent.map((d) => d.foreign));
  const individual = sum(recent.map((d) => d.individual));
  const metrics = { institution, foreign, individual };
  if (institution + foreign <= 0) {
    return { pass: false, reason: '기관+외국인이 순매수가 아님', metrics };
  }
  if (individual >= 0) {
    return { pass: false, reason: '개인도 순매수 중 (기관/외국인과 방향이 같음)', metrics };
  }
  return { pass: true, reason: `기관 ${institution}, 외국인 ${foreign} 순매수 / 개인 ${individual}`, metrics };
}
