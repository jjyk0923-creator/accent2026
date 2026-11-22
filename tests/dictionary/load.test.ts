import { describe, expect, it } from 'vitest';
import { loadDictionary } from '@/dictionary/load';
import { REGIONS } from '@/dictionary/types';

describe('loadDictionary', () => {
  const entries = loadDictionary();

  it('includes all five regions', () => {
    const regions = new Set(entries.map((e) => e.region));
    expect([...regions].sort()).toEqual([...REGIONS].sort());
  });

  it('has globally unique ids', () => {
    const ids = entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every entry a non-empty source name', () => {
    for (const e of entries) expect(e.source.name.trim()).not.toBe('');
  });

  it('contains the seed entries named in the plan', () => {
    const find = (region: string, form: string) =>
      entries.find((e) => e.region === region && e.form === form);
    expect(find('jeolla', '거시기')?.kind).toBe('word');
    expect(find('jeolla', '허니께')?.standard).toBe('하니까');
    expect(find('jeju', '혼저')?.standard).toBe('어서');
  });
});
