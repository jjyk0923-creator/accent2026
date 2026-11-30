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

  /** 실패 기록 저장. 같은 날 정상 스캔이 이미 있으면 그것을 지우지 않는다. */
  function saveFailed(note: string, errorCount: number, results: StockResult[] = []): ScanSummary {
    log(note);
    const prev = db.listDates().find((d) => d.date === today);
    if (prev && prev.status !== 'failed') {
      log(`같은 날(${today})의 기존 ${prev.status} 스캔 결과를 유지합니다.`);
    } else {
      db.saveScan(today, { status: 'failed', errorCount, note }, results);
    }
    return { status: 'failed', errorCount, passed: 0 };
  }

  try {
    pool = await fetchPoolCandidates(client, {
      volume: criteria.pool.volumeRankTop, fluctuation: criteria.pool.fluctuationRankTop,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return saveFailed(`후보 풀 조회 실패: ${msg}`, 1);
  }
  if (pool.length === 0) {
    return saveFailed('후보 풀이 비어 있음 (순위 API 응답 확인 필요: docs/kis-api-notes.md)', 1);
  }

  const results: StockResult[] = [];
  let errorCount = 0;
  let firstError = '';
  for (const { code, name } of pool) {
    try {
      results.push(await evaluate(deps, code, name));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errorCount++;
      firstError ||= msg;
      log(`${code} ${name} 실패: ${msg}`);
      results.push({
        code, name, passNews: false, passChart: false, passFlow: false, passed: false,
        news: errored(msg), chart: errored(msg), flow: errored(msg), scenario: null, error: msg,
      });
    }
  }

  if (errorCount === results.length) {
    return saveFailed(`모든 종목 조회 실패 (예: ${firstError})`, errorCount, results);
  }
  const status = errorCount === 0 ? 'ok' : 'partial';
  const passed = results.filter((r) => r.passed).length;
  const note = `후보 ${results.length}개, 통과 ${passed}개` + (errorCount ? ` / ${errorCount}건 조회 실패 (예: ${firstError})` : '');
  db.saveScan(today, { status, errorCount, note }, results);
  return { status, errorCount, passed };
}
