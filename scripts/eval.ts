import { readFileSync, writeFileSync } from 'node:fs';
import { createAnthropicClient } from '../src/translate/anthropicClient';
import { sourceCoverage } from '../src/translate/evaluate';
import { translate } from '../src/translate/translate';
import type { TranslationResult } from '../src/translate/schema';

type Case = { id: string; region: string; input: string; expectedEasyKo: string; mustMentionNuance?: string };
const { reviewStatus, cases } = JSON.parse(readFileSync('tests/eval/cases.json', 'utf8')) as {
  reviewStatus: string;
  cases: Case[];
};

const llm = createAnthropicClient();
const rows: Array<{ case: Case; result?: TranslationResult; error?: string; nuanceHit?: boolean }> = [];

for (const c of cases) {
  try {
    const result = await translate({ text: c.input }, { llm });
    const nuanceText = `${result.nuance.summary} ${result.caution ?? ''}`;
    rows.push({ case: c, result, nuanceHit: c.mustMentionNuance ? nuanceText.includes(c.mustMentionNuance) : undefined });
  } catch (e) {
    rows.push({ case: c, error: e instanceof Error ? e.message : String(e) });
  }
}

const regions = [...new Set(cases.map((c) => c.region))];
const summary = regions.map((region) => {
  const mine = rows.filter((r) => r.case.region === region);
  const ok = mine.flatMap((r) => (r.result ? [r.result] : []));
  const nuanceChecked = mine.filter((r) => r.nuanceHit !== undefined);
  return {
    region,
    cases: mine.length,
    errors: mine.length - ok.length,
    detectedRegionRate: ok.filter((r) => r.region === region).length / (ok.length || 1),
    sourceCoverage: sourceCoverage(ok),
    nuanceHitRate: nuanceChecked.length ? nuanceChecked.filter((r) => r.nuanceHit).length / nuanceChecked.length : null,
  };
});

writeFileSync('eval-report.json', JSON.stringify({ reviewStatus, summary, rows }, null, 2));
console.table(summary);
console.log(`상세 결과: eval-report.json (정답 문장 reviewStatus: ${reviewStatus} — 원어민 검수 전)`);
