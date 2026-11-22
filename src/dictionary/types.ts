export type Region = 'gyeongsang' | 'jeolla' | 'chungcheong' | 'jeju' | 'gangwon';

export const REGIONS: readonly Region[] = [
  'gyeongsang',
  'jeolla',
  'chungcheong',
  'jeju',
  'gangwon',
];

export type DictEntry = {
  id: string;
  region: Region;
  form: string;
  kind: 'word' | 'ending';
  standard: string;
  en: string;
  nuance?: string;
  warmth?: 1 | 2 | 3 | 4 | 5;
  formality?: 1 | 2 | 3 | 4 | 5;
  source: { name: string; url?: string; license: string };
  confidence: 'high' | 'medium';
};
