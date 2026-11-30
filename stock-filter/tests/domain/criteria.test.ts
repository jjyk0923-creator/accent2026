import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadCriteria } from '@/domain/criteria';

describe('loadCriteria', () => {
  it('reads the default config with the spec initial values', () => {
    const c = loadCriteria();
    expect(c.news.lookbackDays).toBe(3);
    expect(c.chart.volumeAvgDays).toBe(20);
    expect(c.flow.days).toBe(5);
  });

  it('names the missing field when the config is invalid', () => {
    const dir = mkdtempSync(join(tmpdir(), 'crit-'));
    const p = join(dir, 'bad.json');
    writeFileSync(p, JSON.stringify({ news: { goodKeywords: [], badKeywords: [] } }));
    expect(() => loadCriteria(p)).toThrow(/lookbackDays/);
  });
});
