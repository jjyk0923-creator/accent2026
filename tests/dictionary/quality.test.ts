import { describe, expect, it } from 'vitest';
import { loadDictionary } from '@/dictionary/load';
import { findMatches } from '@/dictionary/lookup';
import { shortfalls, summarizeDictionary } from '@/dictionary/stats';
import type { DictEntry } from '@/dictionary/types';

const entries = loadDictionary();

describe('dictionary quality', () => {
  it('gives every word a nuance note and every ending warmth and formality scores', () => {
    for (const e of entries) {
      if (e.kind === 'ending') {
        expect(e.warmth, e.id).toBeDefined();
        expect(e.formality, e.id).toBeDefined();
      } else {
        expect(e.nuance?.trim(), e.id).toBeTruthy();
      }
    }
  });

  it('never lists a form whose standard equivalent is identical', () => {
    for (const e of entries) expect(e.standard, e.id).not.toBe(e.form);
  });

  it('does not match plain standard Korean (false-positive guard)', () => {
    const standardSentences = [
      '아이가 학교에 갑니다',
      '오메가3를 먹어요',
      '싸게 팔아요',
      '하모니카를 불어요',
      '가시나무가 자랐어요',
      '수다를 떨어요',
      '무사히 도착했어요',
      '디비전 경기를 봤어요',
      '고마워요 정말 고맙습니다',
      '엄마가 요리를 하세요',
      '친구와 같이 가세요',
      '이것은 그것보다 큽니다',
      '어디에 가세요',
      '오늘 점심은 김치찌개를 먹을까요?',
    ];
    for (const s of standardSentences) {
      expect(findMatches(s).map((m) => m.entry.form), s).toEqual([]);
    }
  });
});

describe('dictionary stats', () => {
  const fake = (region: DictEntry['region'], n: number): DictEntry[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `${region}-${i}`, region, form: `f${i}`, kind: 'word', standard: 's', en: 'e',
      source: { name: 'manual-draft', license: 'project-owned' }, confidence: 'medium',
    }));

  it('counts entries per region, source and confidence', () => {
    const s = summarizeDictionary([...fake('jeolla', 3), ...fake('jeju', 1)]);
    expect(s.byRegion).toMatchObject({ jeolla: 3, jeju: 1, gyeongsang: 0 });
    expect(s.bySource['manual-draft']).toBe(4);
    expect(s.byConfidence.medium).toBe(4);
  });

  it('reports the regions that fall below the minimum', () => {
    const all = [...fake('jeolla', 200), ...fake('jeju', 199)];
    expect(shortfalls(all, 200)).toEqual(['gyeongsang', 'chungcheong', 'jeju', 'gangwon']);
  });
});
