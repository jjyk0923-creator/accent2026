import type { TranslationResult } from './schema';

export function sourceCoverage(results: TranslationResult[]): number {
  const words = results.flatMap((r) => r.words);
  if (words.length === 0) return 0;
  return words.filter((w) => w.sourceEntryId !== null).length / words.length;
}
