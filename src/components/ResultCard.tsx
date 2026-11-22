import type { TranslationResult } from '@/translate/schema';
import { REGION_LABELS } from './regionLabels';
import { ShareButton } from './ShareButton';

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="meter" aria-label={`${label} ${value}/5`}>
      <span className="meter-label">{label}</span>
      <span aria-hidden="true">{'■'.repeat(value)}{'□'.repeat(5 - value)}</span>
    </div>
  );
}

function RegionLine({ result }: { result: TranslationResult }) {
  if (result.region) {
    const percent = Math.round(result.regionConfidence * 100);
    return <p className="region">📍 {REGION_LABELS[result.region]} (확신도 {percent}%)</p>;
  }
  if (result.candidates.length > 1) {
    const names = result.candidates.map((r) => REGION_LABELS[r]).join(' · ');
    return <p className="region">지역을 확실히 알기 어려워요. 후보: {names}</p>;
  }
  return null;
}

export function ResultCard({ result, original }: { result: TranslationResult; original?: string }) {
  return (
    <article className="card">
      <RegionLine result={result} />

      <section>
        <h2>쉬운 말로</h2>
        <p className="big">{result.easyKo}</p>
      </section>

      <section>
        <h2>English</h2>
        <p>{result.en}</p>
      </section>

      {result.isStandard ? (
        <p className="notice">표준어로 보여요. 풀이할 사투리가 없어요.</p>
      ) : (
        <section>
          <h2>단어 풀이</h2>
          <ul className="words">
            {result.words.map((w) => (
              <li key={`${w.surface}-${w.sourceEntryId ?? 'est'}`}>
                <strong>{w.surface}</strong> <span>{w.meaning}</span>{' '}
                {w.estimated ? (
                  <span className="badge badge-est">추정</span>
                ) : (
                  <span className="badge badge-src">{result.sources?.[w.sourceEntryId!] ?? '사전'}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>뉘앙스</h2>
        <Meter label="따뜻함" value={result.nuance.warmth} />
        <Meter label="격식" value={result.nuance.formality} />
        <p>{result.nuance.summary}</p>
      </section>

      {result.caution && (
        <section className="caution">
          <h2>이럴 땐 조심!</h2>
          <p>{result.caution}</p>
        </section>
      )}

      {original && <ShareButton original={original} result={result} />}
    </article>
  );
}
