'use client';

import { useState, type FormEvent } from 'react';
import { attribution } from '../lib/license';
import type { Item, Kind } from '../lib/sources';

type Result = { items: Item[]; errors: { source: string; message: string }[] };

export default function Page() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('image');
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setStatus('검색 중…');
    setResult(null);
    try {
      const res = await fetch(`/api/search?${new URLSearchParams({ q, kind })}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setStatus('');
    } catch (err) {
      setStatus(`검색 실패: ${err instanceof Error ? err.message : err}`);
    }
  }

  async function copy(item: Item) {
    const text = attribution(item);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`${item.source}-${item.id}`);
    } catch {
      window.prompt('아래 문구를 복사하세요', text);
    }
  }

  return (
    <main>
      <h1>무료 이미지·영상 찾기</h1>
      <form onSubmit={submit}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색어 (영어가 결과가 많아요)" maxLength={200} />
        <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="종류">
          <option value="image">이미지</option>
          <option value="video">영상</option>
        </select>
        <button type="submit">검색</button>
      </form>
      <p className="note">
        퍼블릭 도메인, CC0, CC BY, Pexels 라이선스만 보여 줍니다. 라이선스는 올린 사람이 표시한 정보이며, 인물의 초상권과 상표는 따로 확인하세요.
      </p>
      {status && <p role="status">{status}</p>}
      {result?.errors.map((e) => (
        <p key={e.source} role="alert">⚠ {e.source} 검색 실패: {e.message}</p>
      ))}
      {result && result.items.length === 0 && <p>표시할 결과가 없습니다.</p>}
      <section className="grid">
        {result?.items.map((item) => {
          const key = `${item.source}-${item.id}`;
          return (
            <article className="card" key={key}>
              <img src={item.thumbUrl} alt={item.title} loading="lazy" referrerPolicy="no-referrer" />
              <div>
                <strong>{item.title}</strong>
                <span>{item.creator || '작성자 미상'} · {item.license} · {item.source}</span>
                <a href={item.pageUrl} target="_blank" rel="noreferrer">원본에서 라이선스 확인</a>
                <div className="actions">
                  <a className="btn" href={`/api/download?${new URLSearchParams({ source: item.source, id: item.id, kind: item.kind })}`} download>
                    다운로드
                  </a>
                  <button type="button" onClick={() => copy(item)}>{copied === key ? '복사됨' : '출처 복사'}</button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
