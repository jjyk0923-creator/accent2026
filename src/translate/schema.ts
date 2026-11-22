import { z } from 'zod';
import { REGIONS, type Region } from '@/dictionary/types';
import type { Match } from '@/dictionary/lookup';

export type WordNote = {
  surface: string;
  meaning: string;
  sourceEntryId: string | null;
  estimated: boolean;
};

export type TranslationResult = {
  easyKo: string;
  en: string;
  region: Region | null;
  regionConfidence: number;
  candidates: Region[];
  isStandard: boolean;
  words: WordNote[];
  nuance: { warmth: 1 | 2 | 3 | 4 | 5; formality: 1 | 2 | 3 | 4 | 5; summary: string };
  caution?: string;
  sources?: Record<string, string>;
};

export class BadOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadOutputError';
  }
}

const regionEnum = z.enum(REGIONS as [Region, ...Region[]]);
const scale = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

const RawSchema = z.object({
  easyKo: z.string().trim().min(1),
  en: z.string().trim().min(1),
  region: regionEnum.nullable(),
  regionConfidence: z.number().min(0).max(1),
  candidates: z.array(regionEnum).default([]),
  isStandard: z.boolean(),
  words: z.array(
    z.object({
      surface: z.string().min(1),
      meaning: z.string().min(1),
      sourceEntryId: z.string().nullable(),
      estimated: z.boolean().optional(),
    }),
  ),
  nuance: z.object({ warmth: scale, formality: scale, summary: z.string().min(1) }),
  caution: z.string().optional(),
});

export const TranslationResultSchema = RawSchema.transform(
  (raw): TranslationResult => ({
    ...raw,
    words: raw.words.map((w) => ({
      surface: w.surface,
      meaning: w.meaning,
      sourceEntryId: w.sourceEntryId,
      estimated: w.sourceEntryId === null,
    })),
  }),
);

export function normalizeResult(raw: unknown, matches: Match[]): TranslationResult {
  const parsed = TranslationResultSchema.safeParse(raw);
  if (!parsed.success) throw new BadOutputError(parsed.error.message);
  const knownIds = new Set(matches.map((m) => m.entry.id));
  const result = parsed.data;
  return {
    ...result,
    words: result.words.map((w) => {
      const sourceEntryId = w.sourceEntryId !== null && knownIds.has(w.sourceEntryId) ? w.sourceEntryId : null;
      return { ...w, sourceEntryId, estimated: sourceEntryId === null };
    }),
  };
}
