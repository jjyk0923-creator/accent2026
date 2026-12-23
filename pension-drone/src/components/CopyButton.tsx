'use client';
import { useEffect, useState } from 'react';

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  useEffect(() => setState('idle'), [text]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('failed');
    }
  }

  return (
    <>
      <button type="button" onClick={copy}>{state === 'done' ? '복사됐어요' : label}</button>
      {state === 'failed' && <p role="alert" className="error">자동 복사가 막혀 있어요. 글을 길게 눌러 직접 복사해 주세요.</p>}
    </>
  );
}
