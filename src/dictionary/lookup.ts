import { loadDictionary } from './load';
import type { DictEntry, Region } from './types';

export type Match = { entry: DictEntry; start: number; end: number };
export type RegionGuess = { region: Region | null; confidence: number; candidates: Region[] };

const TRAILING_PUNCTUATION = /[.,!?~…'"”’)\]]+$/;
const MIN_CONFIDENCE = 0.5;
const SINGLE_MATCH_CONFIDENCE = 0.7;

function occurrences(text: string, entry: DictEntry): Match[] {
  const found: Match[] = [];
  if (entry.kind === 'word') {
    for (let i = text.indexOf(entry.form); i !== -1; i = text.indexOf(entry.form, i + 1)) {
      found.push({ entry, start: i, end: i + entry.form.length });
    }
    return found;
  }
  for (const token of text.matchAll(/\S+/g)) {
    const bare = token[0].replace(TRAILING_PUNCTUATION, '');
    if (bare.length > 0 && bare.endsWith(entry.form)) {
      const end = token.index + bare.length;
      found.push({ entry, start: end - entry.form.length, end });
    }
  }
  return found;
}

export function findMatches(text: string, entries: DictEntry[] = loadDictionary()): Match[] {
  const candidates = entries.flatMap((entry) => occurrences(text, entry));
  candidates.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const chosen: Match[] = [];
  for (const c of candidates) {
    if (!chosen.some((m) => c.start < m.end && m.start < c.end)) chosen.push(c);
  }
  return chosen.sort((a, b) => a.start - b.start);
}

export function detectRegion(matches: Match[]): RegionGuess {
  if (matches.length === 0) return { region: null, confidence: 0, candidates: [] };
  const counts = new Map<Region, number>();
  for (const m of matches) counts.set(m.entry.region, (counts.get(m.entry.region) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const [top, topCount] = ranked[0];
  const secondCount = ranked[1]?.[1] ?? 0;
  const confidence =
    matches.length === 1 ? SINGLE_MATCH_CONFIDENCE : (topCount - secondCount) / matches.length;
  return {
    region: confidence >= MIN_CONFIDENCE ? top : null,
    confidence,
    candidates: ranked.map(([region]) => region),
  };
}
