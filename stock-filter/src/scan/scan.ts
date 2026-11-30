import type { KisClient } from '../kis/client';
import { fetchCandles, fetchFlow, fetchNews, fetchPoolCandidates } from '../kis/endpoints';
import type { Db, StockResult } from '../db/db';
import type { Criteria } from '../domain/criteria';
import type { GateResult } from '../domain/types';
import { judgeChart, judgeFlow, judgeNews } from '../domain/gates';
import { buildScenario } from '../domain/report';

export type ScanDeps = {
  client: KisClient;
  db: Db;
  criteria: Criteria;
  today: string; // YYYYMMDD
  log: (m: string) => void;
};

export type ScanSummary = { status: 'ok' | 'partial' | 'failed'; errorCount: number; passed: number };

const skipped = (why: string): GateResult => ({ pass: false, reason: `평가 안 함 (${why})`, metrics: {} });
const errored = (msg: string): GateResult => ({ pass: false, reason: `조회 실패: ${msg}`, metrics: {} });

async function evaluate(deps: ScanDeps, code: string, name: string): Promise<StockResult> {
  const { client, criteria, today } = deps;
  const news = judgeNews(await fetchNews(client, code), criteria.news, today);
  let chart = skipped('기사 관문 탈락');
  let flow = skipped('앞 관문 탈락');
  if (news.pass && news.newsDate) {
    const count = criteria.chart.volumeAvgDays + criteria.news.lookbackDays + 5;
    chart = judgeChart(await fetchCandles(client, code, count, { today }), news.newsDate, criteria.chart);
    if (chart.pass) flow = judgeFlow(await fetchFlow(client, code, criteria.flow.days), criteria.flow);
    else flow = skipped('차트 관문 탈락');
  }
  const passed = news.pass && chart.pass && flow.pass;
  return {
    code, name, passNews: news.pass, passChart: chart.pass, passFlow: flow.pass, passed,
    news, chart, flow, scenario: passed ? buildScenario({ news, chart, flow }) : null, error: null,
  };
}

export async function runScan(deps: ScanDeps): Promise<ScanSummary> {
  const { client, db, criteria, today, log } = deps;
  let pool: { code: string; name: string }[];
  try {
    pool = await fetchPoolCandidates(client, {
      volume: criteria.pool.volumeRankTop, fluctuation: criteria.pool.fluctuationRankTop,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    log(`후보 풀 조회 실패: ${msg}`);
    db.saveScan(today, { status: 'failed', errorCount: 1, note: `후보 풀 조회 실패: ${msg}` }, []);
    return { status: 'failed', errorCount: 1, passed: 0 };
  }

  const results: StockResult[] = [];
  let errorCount = 0;
  for (const { code, name } of pool) {
    try {
      results.push(await evaluate(deps, code, name));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errorCount++;
      log(`${code} ${name} 실패: ${msg}`);
      results.push({
        code, name, passNews: false, passChart: false, passFlow: false, passed: false,
        news: errored(msg), chart: errored(msg), flow: errored(msg), scenario: null, error: msg,
      });
    }
  }

  const status = errorCount === 0 ? 'ok' : errorCount === results.length ? 'failed' : 'partial';
  const passed = results.filter((r) => r.passed).length;
  db.saveScan(today, { status, errorCount, note: `후보 ${results.length}개, 통과 ${passed}개` }, results);
  return { status, errorCount, passed };
}
