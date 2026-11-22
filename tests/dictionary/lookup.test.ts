import { describe, expect, it } from 'vitest';
import { detectRegion, findMatches } from '@/dictionary/lookup';
import type { DictEntry, Region } from '@/dictionary/types';

const entry = (
  id: string,
  region: Region,
  form: string,
  kind: 'word' | 'ending' = 'word',
): DictEntry => ({
  id,
  region,
  form,
  kind,
  standard: 'x',
  en: 'x',
  source: { name: 'test', license: 'test' },
  confidence: 'high',
});

describe('findMatches', () => {
  it('finds seed words with their positions in the text', () => {
    const text = '아따 거시기 허니께 갖다주쇼잉';
    const matches = findMatches(text);
    const byForm = new Map(matches.map((m) => [m.entry.form, m]));
    expect(byForm.get('거시기')).toMatchObject({ start: text.indexOf('거시기'), end: text.indexOf('거시기') + 3 });
    expect(byForm.get('허니께')).toMatchObject({ start: text.indexOf('허니께'), end: text.indexOf('허니께') + 3 });
  });

  it('matches an ending only at the end of a whitespace token', () => {
    const ending = [entry('e1', 'jeolla', '쇼잉', 'ending')];
    expect(findMatches('갖다주쇼잉', ending)).toHaveLength(1);
    expect(findMatches('갖다주쇼잉하다', ending)).toHaveLength(0);
  });

  it('ignores trailing punctuation when matching an ending', () => {
    const ending = [entry('e1', 'jeolla', '쇼잉', 'ending')];
    const text = '갖다주쇼잉~!';
    const [m] = findMatches(text, ending);
    expect(m.start).toBe(text.indexOf('쇼잉'));
    expect(m.end).toBe(text.indexOf('쇼잉') + 2);
  });

  it('keeps only the longer form when matches overlap', () => {
    const entries = [entry('short', 'jeolla', '아따'), entry('long', 'jeolla', '아따아따')];
    const matches = findMatches('아따아따', entries);
    expect(matches.map((m) => m.entry.id)).toEqual(['long']);
  });

  it('returns matches ordered by start position', () => {
    const entries = [entry('b', 'jeolla', '허니께'), entry('a', 'jeolla', '거시기')];
    const matches = findMatches('거시기 허니께', entries);
    expect(matches.map((m) => m.entry.id)).toEqual(['a', 'b']);
  });

  it('finds nothing in plain standard Korean', () => {
    expect(findMatches('오늘 점심은 김치찌개를 먹을까요?')).toEqual([]);
  });
});

describe('detectRegion', () => {
  const matchesOf = (...regions: Region[]) =>
    regions.map((r, i) => ({ entry: entry(`${r}-${i}`, r, `f${i}`), start: i, end: i + 1 }));

  it('picks jeolla with high confidence when only jeolla entries match', () => {
    const guess = detectRegion(matchesOf('jeolla', 'jeolla', 'jeolla'));
    expect(guess.region).toBe('jeolla');
    expect(guess.confidence).toBeGreaterThanOrEqual(0.7);
  });

  it('refuses to pick a region when two regions are evenly mixed', () => {
    const guess = detectRegion(matchesOf('jeolla', 'gyeongsang'));
    expect(guess.region).toBeNull();
    expect(guess.confidence).toBeLessThan(0.5);
    expect(guess.candidates).toEqual(expect.arrayContaining(['jeolla', 'gyeongsang']));
  });

  it('returns an empty guess when nothing matched', () => {
    expect(detectRegion([])).toEqual({ region: null, confidence: 0, candidates: [] });
  });
});
