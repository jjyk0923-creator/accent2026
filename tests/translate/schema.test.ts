import { describe, expect, it } from 'vitest';
import { BadOutputError, normalizeResult } from '@/translate/schema';
import type { Match } from '@/dictionary/lookup';
import type { DictEntry } from '@/dictionary/types';

const entry: DictEntry = {
  id: 'jeolla-001',
  region: 'jeolla',
  form: '거시기',
  kind: 'word',
  standard: '그것',
  en: 'that thing',
  source: { name: 'manual-draft', license: 'project-owned' },
  confidence: 'medium',
};
const matches: Match[] = [{ entry, start: 3, end: 6 }];

const raw = (words: unknown[], overrides: Record<string, unknown> = {}) => ({
  easyKo: '저기, 그거 좀 갖다주세요.',
  en: 'Hey, could you bring me that thing?',
  region: 'jeolla',
  regionConfidence: 0.9,
  candidates: ['jeolla'],
  isStandard: false,
  words,
  nuance: { warmth: 4, formality: 2, summary: '친근하게 부탁하는 말투예요.' },
  ...overrides,
});

describe('normalizeResult', () => {
  it('passes a well-formed result through unchanged', () => {
    const input = raw([
      { surface: '거시기', meaning: '그것', sourceEntryId: 'jeolla-001', estimated: false },
    ]);
    expect(normalizeResult(input, matches)).toEqual(input);
  });

  it('turns an invented source id into an estimated word without a source', () => {
    const result = normalizeResult(
      raw([{ surface: '쪼까', meaning: '조금', sourceEntryId: 'made-up-id', estimated: false }]),
      matches,
    );
    expect(result.words[0]).toMatchObject({ sourceEntryId: null, estimated: true });
  });

  it('clears estimated when the source id really exists', () => {
    const result = normalizeResult(
      raw([{ surface: '거시기', meaning: '그것', sourceEntryId: 'jeolla-001', estimated: true }]),
      matches,
    );
    expect(result.words[0]).toMatchObject({ sourceEntryId: 'jeolla-001', estimated: false });
  });

  it('rejects a nuance score outside 1-5', () => {
    const bad = raw([], { nuance: { warmth: 7, formality: 2, summary: 'x' } });
    expect(() => normalizeResult(bad, matches)).toThrow(BadOutputError);
  });

  it('rejects an empty easy-Korean translation', () => {
    expect(() => normalizeResult(raw([], { easyKo: '' }), matches)).toThrow(BadOutputError);
  });

  it('rejects output that is not an object', () => {
    expect(() => normalizeResult('not json', matches)).toThrow(BadOutputError);
  });
});
