'use client';

import { useState } from 'react';
import type { TranslationResult } from '@/translate/schema';
import { ResultCard } from './ResultCard';

const MAX = 300;
const EXAMPLES = ['아따 거시기 허니께 갖다주쇼잉', '머하노 퍼뜩 무라', '혼저 옵서예'];

export function TranslatorForm() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [submittedText, setSubmittedText] = useState('');

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data?.error?.message ?? '번역에 실패했어요. 다시 시도해 주세요.');
      } else {
        setResult(data as TranslationResult);
        setSubmittedText(text.trim());
      }
    } catch {
      setResult(null);
      setError('네트워크 오류가 났어요. 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  }

  const count = [...text].length;
  const disabled = loading || text.trim() === '' || count > MAX;

  return (
    <div>
      <form onSubmit={submit}>
        <label htmlFor="dialect-input" className="sr-only">사투리 문장</label>
        <textarea
          id="dialect-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="알아듣기 어려운 사투리를 붙여 넣어 보세요"
          rows={4}
        />
        <div className="row">
          <span className={count > MAX ? 'count over' : 'count'}>{count}/{MAX}</span>
          <button type="submit" disabled={disabled}>{loading ? '풀이 중…' : '풀이하기'}</button>
        </div>
        <div className="examples">
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" className="chip" onClick={() => setText(ex)}>{ex}</button>
          ))}
        </div>
      </form>

      {error && (
        <div role="alert" className="error">
          <p>{error}</p>
          <button type="button" onClick={() => submit()} disabled={loading}>다시 시도</button>
        </div>
      )}
      {result && <ResultCard result={result} original={submittedText} />}
    </div>
  );
}
