import { describe, expect, it } from 'vitest';
import cases from './cases.json';
import { sourceCoverage } from '@/translate/evaluate';
import { REGIONS } from '@/dictionary/types';
import type { TranslationResult } from '@/translate/schema';

const MIN_CASES: Record<string, number> = {
  gyeongsang: 30,
  jeolla: 30,
  chungcheong: 30,
  jeju: 30,
  gangwon: 8,
};

describe('eval cases', () => {
  it('is marked as a draft until native speakers review it', () => {
    expect(cases.reviewStatus).toBe('draft');
  });

  it('has enough cases per region', () => {
    for (const region of REGIONS) {
      const n = cases.cases.filter((c) => c.region === region).length;
      expect(n, region).toBeGreaterThanOrEqual(MIN_CASES[region]);
    }
  });

  it('has unique ids, only known regions, and non-empty text', () => {
    const ids = cases.cases.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of cases.cases) {
      expect(REGIONS).toContain(c.region);
      expect(c.input.trim(), c.id).not.toBe('');
      expect(c.expectedEasyKo.trim(), c.id).not.toBe('');
    }
  });
});

describe('sourceCoverage', () => {
  const result = (ids: Array<string | null>) =>
    ({
      words: ids.map((id, i) => ({ surface: `w${i}`, meaning: 'm', sourceEntryId: id, estimated: id === null })),
    }) as unknown as TranslationResult;

  it('returns the share of words that have a dictionary source', () => {
    expect(sourceCoverage([result(['a', 'b']), result(['c', null])])).toBe(0.75);
  });

  it('returns 0 when there are no word notes at all', () => {
    expect(sourceCoverage([result([])])).toBe(0);
  });
});
