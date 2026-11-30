import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

export const CriteriaSchema = z.object({
  news: z.object({
    lookbackDays: z.number().int().positive(),
    goodKeywords: z.array(z.string()),
    badKeywords: z.array(z.string()),
  }),
  chart: z.object({
    volumeAvgDays: z.number().int().positive(),
    volumeRatioMin: z.number().positive(),
    closeTolerancePct: z.number().min(0),
  }),
  flow: z.object({ days: z.number().int().positive() }),
  pool: z.object({
    volumeRankTop: z.number().int().positive(),
    fluctuationRankTop: z.number().int().positive(),
  }),
  backfill: z.object({ horizonsDays: z.array(z.number().int().positive()).min(1) }),
});

export type Criteria = z.infer<typeof CriteriaSchema>;

export function loadCriteria(path: string = resolve(process.cwd(), 'config/criteria.json')): Criteria {
  const parsed = CriteriaSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`criteria.json 형식 오류: ${fields}`);
  }
  return parsed.data;
}
