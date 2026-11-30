import type { KisClient } from '../kis/client';
import { fetchCandles } from '../kis/endpoints';
import type { Db } from '../db/db';
import type { Criteria } from '../domain/criteria';
import type { Candle } from '../domain/types';

export type BackfillDeps = { client: KisClient; db: Db; criteria: Criteria; today: string };

const CANDLE_COUNT = 60;

export async function runBackfill(deps: BackfillDeps): Promise<{ saved: number; skipped: number; failed: number }> {
  const { client, db, criteria, today } = deps;
  const pending = db.listPendingReturns(criteria.backfill.horizonsDays, today);
  const cache = new Map<string, Candle[] | null>();
  let saved = 0;
  let skipped = 0;
  let failed = 0;

  for (const { date, code, horizonDays } of pending) {
    if (!cache.has(code)) {
      try {
        cache.set(code, await fetchCandles(client, code, CANDLE_COUNT, { today }));
      } catch {
        cache.set(code, null);
      }
    }
    const candles = cache.get(code);
    if (candles === null) {
      failed++;
      continue;
    }
    const base = candles?.findIndex((c) => c.date === date) ?? -1;
    const target = candles && base >= 0 ? candles[base + horizonDays] : undefined;
    if (!candles || base < 0 || !target) {
      skipped++;
      continue;
    }
    const returnPct = Math.round((target.close / candles[base].close - 1) * 10000) / 100;
    db.saveReturn(date, code, horizonDays, target.close, returnPct);
    saved++;
  }
  return { saved, skipped, failed };
}
