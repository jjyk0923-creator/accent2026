'use client';

import { useRef, useState } from 'react';
import type { TranslationResult } from '@/translate/schema';
import { ShareCard } from './ShareCard';
import { browserShareDeps, shareCard } from './shareImage';

export function ShareButton({ original, result }: { original: string; result: TranslationResult }) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onClick() {
    if (!ref.current) return;
    setBusy(true);
    setMessage(null);
    try {
      const outcome = await shareCard(ref.current, await browserShareDeps());
      setMessage(outcome === 'downloaded' ? '이미지를 저장했어요.' : null);
    } catch {
      setMessage('카드를 만들지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="share-offscreen" aria-hidden="true">
        <ShareCard ref={ref} original={original} result={result} />
      </div>
      <button type="button" onClick={onClick} disabled={busy}>공유 카드 만들기</button>
      {message && <p role="status" className="notice">{message}</p>}
    </div>
  );
}
