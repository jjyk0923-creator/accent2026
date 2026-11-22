import { forwardRef } from 'react';
import type { TranslationResult } from '@/translate/schema';
import { RegionBadge } from './RegionBadge';

type Props = { original: string; result: TranslationResult };

export const ShareCard = forwardRef<HTMLDivElement, Props>(function ShareCard({ original, result }, ref) {
  return (
    <div ref={ref} className="share-card">
      <RegionBadge region={result.region} />
      <p className="share-original">{original}</p>
      <p className="share-easy">{result.easyKo}</p>
      <p className="share-en">{result.en}</p>
      <p className="share-brand">팔도말싸미</p>
    </div>
  );
});
