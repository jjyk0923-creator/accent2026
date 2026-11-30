import { describe, it, expect } from 'vitest';
import { buildScenario } from '@/domain/report';
import type { GateResult } from '@/domain/types';

const g = (metrics: GateResult['metrics'], pass = true): GateResult => ({ pass, reason: 'r', metrics });

describe('buildScenario', () => {
  it('puts the gate metrics into the text', () => {
    const s = buildScenario({
      news: g({ newsDate: '20261126', goodArticles: 2 }),
      chart: g({ volumeRatio: 2, returnSinceNewsPct: 5 }),
      flow: g({ institution: 25, foreign: 25, individual: -50 }),
    });
    expect(s).toContain('5%');
    expect(s).toContain('2배');
    expect(s).toContain('20261126');
  });

  it('never uses recommendation wording', () => {
    const s = buildScenario({ news: g({}), chart: g({}), flow: g({}) });
    expect(s).not.toMatch(/추천|매수하/);
  });

  it('does not throw when metrics are missing and does not print undefined', () => {
    const s = buildScenario({ news: g({}), chart: g({}), flow: g({}) });
    expect(s.length).toBeGreaterThan(0);
    expect(s).not.toMatch(/undefined|NaN/);
  });
});
