import type { Region } from '@/dictionary/types';
import { REGION_LABELS } from './regionLabels';

const EMOJI: Record<Region, string> = {
  jeju: '🍊',
  gyeongsang: '🌊',
  jeolla: '🍚',
  chungcheong: '🌾',
  gangwon: '🏔️',
};

export function RegionBadge({ region }: { region: Region | null }) {
  return (
    <span className="region-badge">
      {region ? `${EMOJI[region]} ${REGION_LABELS[region]}` : '❓ 지역 미정'}
    </span>
  );
}
