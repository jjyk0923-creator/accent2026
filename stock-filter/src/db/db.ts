import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { GateResult } from '../domain/types';

export type StockResult = {
  code: string;
  name: string;
  passNews: boolean;
  passChart: boolean;
  passFlow: boolean;
  passed: boolean;
  news: GateResult;
  chart: GateResult;
  flow: GateResult;
  scenario: string | null;
  error: string | null;
};

export type RunInfo = { status: 'ok' | 'partial' | 'failed'; errorCount: number; note: string };

export type Db = {
  saveScan(date: string, run: RunInfo, results: StockResult[]): void;
  listDates(): { date: string; status: string; errorCount: number; passedCount: number; note: string }[];
  listResults(date: string): StockResult[];
  getResult(date: string, code: string): StockResult | undefined;
  saveReturn(date: string, code: string, horizonDays: number, close: number, returnPct: number): void;
  listReturns(): { date: string; code: string; name: string; horizonDays: number; returnPct: number }[];
  listPendingReturns(horizons: number[], asOf: string): { date: string; code: string; horizonDays: number }[];
};

type Row = {
  code: string; name: string; pass_news: number; pass_chart: number; pass_flow: number; passed: number;
  news_json: string; chart_json: string; flow_json: string; scenario: string | null; error: string | null;
};

const toResult = (r: Row): StockResult => ({
  code: r.code, name: r.name,
  passNews: !!r.pass_news, passChart: !!r.pass_chart, passFlow: !!r.pass_flow, passed: !!r.passed,
  news: JSON.parse(r.news_json), chart: JSON.parse(r.chart_json), flow: JSON.parse(r.flow_json),
  scenario: r.scenario, error: r.error,
});

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS scan_runs (
      date TEXT PRIMARY KEY, status TEXT NOT NULL, error_count INTEGER NOT NULL,
      note TEXT NOT NULL, finished_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS results (
      date TEXT NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL,
      pass_news INTEGER NOT NULL, pass_chart INTEGER NOT NULL, pass_flow INTEGER NOT NULL, passed INTEGER NOT NULL,
      news_json TEXT NOT NULL, chart_json TEXT NOT NULL, flow_json TEXT NOT NULL,
      scenario TEXT, error TEXT,
      PRIMARY KEY (date, code)
    );
    CREATE TABLE IF NOT EXISTS returns (
      date TEXT NOT NULL, code TEXT NOT NULL, horizon_days INTEGER NOT NULL,
      close REAL NOT NULL, return_pct REAL NOT NULL,
      PRIMARY KEY (date, code, horizon_days)
    );
  `);

  const saveScan = db.transaction((date: string, run: RunInfo, results: StockResult[]) => {
    db.prepare('DELETE FROM scan_runs WHERE date = ?').run(date);
    db.prepare('DELETE FROM results WHERE date = ?').run(date);
    db.prepare('DELETE FROM returns WHERE date = ?').run(date);
    db.prepare('INSERT INTO scan_runs VALUES (?, ?, ?, ?, ?)')
      .run(date, run.status, run.errorCount, run.note, new Date().toISOString());
    const ins = db.prepare('INSERT INTO results VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    for (const r of results) {
      ins.run(date, r.code, r.name, +r.passNews, +r.passChart, +r.passFlow, +r.passed,
        JSON.stringify(r.news), JSON.stringify(r.chart), JSON.stringify(r.flow), r.scenario, r.error);
    }
  });

  return {
    saveScan: (date, run, results) => saveScan(date, run, results),
    listDates: () =>
      db.prepare(`
        SELECT s.date AS date, s.status AS status, s.error_count AS errorCount, s.note AS note,
          (SELECT COUNT(*) FROM results r WHERE r.date = s.date AND r.passed = 1) AS passedCount
        FROM scan_runs s ORDER BY s.date DESC`).all() as ReturnType<Db['listDates']>,
    listResults: (date) =>
      (db.prepare('SELECT * FROM results WHERE date = ? ORDER BY passed DESC, code ASC').all(date) as Row[]).map(toResult),
    getResult: (date, code) => {
      const r = db.prepare('SELECT * FROM results WHERE date = ? AND code = ?').get(date, code) as Row | undefined;
      return r ? toResult(r) : undefined;
    },
    saveReturn: (date, code, horizonDays, close, returnPct) => {
      db.prepare('INSERT OR REPLACE INTO returns VALUES (?,?,?,?,?)').run(date, code, horizonDays, close, returnPct);
    },
    listReturns: () =>
      db.prepare(`
        SELECT t.date AS date, t.code AS code, r.name AS name, t.horizon_days AS horizonDays, t.return_pct AS returnPct
        FROM returns t JOIN results r ON r.date = t.date AND r.code = t.code
        ORDER BY t.date DESC, t.code, t.horizon_days`).all() as ReturnType<Db['listReturns']>,
    listPendingReturns: (horizons, asOf) => {
      const passedRows = db.prepare('SELECT date, code FROM results WHERE passed = 1 AND date < ? ORDER BY date, code')
        .all(asOf) as { date: string; code: string }[];
      const have = new Set(
        (db.prepare('SELECT date, code, horizon_days AS h FROM returns').all() as { date: string; code: string; h: number }[])
          .map((x) => `${x.date}|${x.code}|${x.h}`),
      );
      return passedRows.flatMap((p) =>
        horizons.filter((h) => !have.has(`${p.date}|${p.code}|${h}`)).map((h) => ({ date: p.date, code: p.code, horizonDays: h })),
      );
    },
  };
}
