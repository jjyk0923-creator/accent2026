import { z } from 'zod';
import { REGIONS, type DictEntry } from './types';
import gyeongsang from './data/gyeongsang.json';
import jeolla from './data/jeolla.json';
import chungcheong from './data/chungcheong.json';
import jeju from './data/jeju.json';
import gangwon from './data/gangwon.json';

const scale = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

const EntrySchema = z.object({
  id: z.string().min(1),
  region: z.enum(REGIONS as [string, ...string[]]),
  form: z.string().min(1),
  kind: z.enum(['word', 'ending']),
  standard: z.string().min(1),
  en: z.string().min(1),
  nuance: z.string().optional(),
  warmth: scale.optional(),
  formality: scale.optional(),
  source: z.object({
    name: z.string().min(1),
    url: z.string().optional(),
    license: z.string().min(1),
  }),
  confidence: z.enum(['high', 'medium']),
});

export function loadDictionary(): DictEntry[] {
  const all = [...gyeongsang, ...jeolla, ...chungcheong, ...jeju, ...gangwon];
  return z.array(EntrySchema).parse(all) as DictEntry[];
}
