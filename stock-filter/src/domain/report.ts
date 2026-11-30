import type { GateResult } from './types';

const has = (v: unknown): v is number | string => v !== undefined && v !== null && v !== '';

/** 세 관문의 수치만으로 만드는 서술. 수치가 없는 문장은 빼고, 권유 표현은 쓰지 않는다. */
export function buildScenario(gates: { news: GateResult; chart: GateResult; flow: GateResult }): string {
  const { news, chart, flow } = gates;
  const parts: string[] = [];

  if (has(news.metrics.newsDate)) {
    const n = has(news.metrics.goodArticles) ? `${news.metrics.goodArticles}건의 ` : '';
    parts.push(`${news.metrics.newsDate}에 ${n}호재 키워드 기사가 나왔습니다.`);
  }
  if (has(chart.metrics.returnSinceNewsPct)) {
    const vol = has(chart.metrics.volumeRatio) ? ` 최근 거래량은 20일 평균의 ${chart.metrics.volumeRatio}배입니다.` : '';
    parts.push(`기사 이후 종가는 기사일 종가 아래로 내려가지 않았고 ${chart.metrics.returnSinceNewsPct}% 변했습니다.${vol}`);
  }
  if (has(flow.metrics.institution) && has(flow.metrics.foreign) && has(flow.metrics.individual)) {
    parts.push(
      `최근 수급은 기관 ${flow.metrics.institution}주, 외국인 ${flow.metrics.foreign}주 순매수이고 개인은 ${flow.metrics.individual}주입니다.`,
    );
  }
  parts.push('세 조건을 모두 충족한 종목이며, 이후 흐름은 보장되지 않는 정보 제공용 요약입니다.');
  return parts.join(' ');
}
