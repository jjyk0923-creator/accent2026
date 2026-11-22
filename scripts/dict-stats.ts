import { loadDictionary } from '../src/dictionary/load';
import { shortfalls, summarizeDictionary } from '../src/dictionary/stats';

const MIN = Number(process.argv.find((a) => a.startsWith('--min='))?.split('=')[1] ?? 200);
const entries = loadDictionary();
const summary = summarizeDictionary(entries);

console.log('지역별 항목 수:', summary.byRegion);
console.log('출처별 항목 수:', summary.bySource);
console.log('확신도 분포:', summary.byConfidence);

const short = shortfalls(entries, MIN);
if (short.length > 0) {
  console.error(`\n게이트 미달 (지역당 최소 ${MIN}개): ${short.join(', ')}`);
  process.exit(1);
}
console.log(`\n게이트 통과 (지역당 최소 ${MIN}개)`);
