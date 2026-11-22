import { REGIONS, type DictEntry, type Region } from './types';

export type DictionarySummary = {
  byRegion: Record<Region, number>;
  bySource: Record<string, number>;
  byConfidence: Record<DictEntry['confidence'], number>;
};

export function summarizeDictionary(entries: DictEntry[]): DictionarySummary {
  const byRegion = Object.fromEntries(REGIONS.map((r) => [r, 0])) as Record<Region, number>;
  const bySource: Record<string, number> = {};
  const byConfidence = { high: 0, medium: 0 };
  for (const e of entries) {
    byRegion[e.region]++;
    bySource[e.source.name] = (bySource[e.source.name] ?? 0) + 1;
    byConfidence[e.confidence]++;
  }
  return { byRegion, bySource, byConfidence };
}

export function shortfalls(entries: DictEntry[], min: number): Region[] {
  const { byRegion } = summarizeDictionary(entries);
  return REGIONS.filter((r) => byRegion[r] < min);
}
