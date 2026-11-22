// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RegionBadge } from '@/components/RegionBadge';
import { ShareCard } from '@/components/ShareCard';
import { ResultCard } from '@/components/ResultCard';
import { shareCard } from '@/components/shareImage';
import { REGIONS } from '@/dictionary/types';
import type { TranslationResult } from '@/translate/schema';

afterEach(cleanup);

const result: TranslationResult = {
  easyKo: '저기, 그거 좀 갖다주세요.',
  en: 'Hey, could you bring me that thing?',
  region: 'jeolla',
  regionConfidence: 0.9,
  candidates: ['jeolla'],
  isStandard: false,
  words: [],
  nuance: { warmth: 4, formality: 2, summary: '친근한 부탁이에요.' },
};

describe('RegionBadge', () => {
  it('renders a different label for each region and for an unknown region', () => {
    const texts = [...REGIONS, null].map((r) => {
      const { container, unmount } = render(<RegionBadge region={r} />);
      const text = container.textContent;
      unmount();
      return text;
    });
    expect(new Set(texts).size).toBe(6);
    expect(texts.join(' ')).toContain('제주');
  });
});

describe('ShareCard', () => {
  it('shows the original text, the easy Korean and the English translation', () => {
    render(<ShareCard original="아따 거시기 허니께" result={result} />);
    expect(screen.getByText('아따 거시기 허니께')).toBeInTheDocument();
    expect(screen.getByText('저기, 그거 좀 갖다주세요.')).toBeInTheDocument();
    expect(screen.getByText('Hey, could you bring me that thing?')).toBeInTheDocument();
  });
});

describe('ResultCard share button', () => {
  it('appears only when the original text is provided', () => {
    const { rerender } = render(<ResultCard result={result} />);
    expect(screen.queryByRole('button', { name: '공유 카드 만들기' })).not.toBeInTheDocument();
    rerender(<ResultCard result={result} original="거시기" />);
    expect(screen.getByRole('button', { name: '공유 카드 만들기' })).toBeInTheDocument();
  });
});

describe('shareCard', () => {
  const node = document.createElement('div');
  const toPng = vi.fn(async () => 'data:image/png;base64,AAAA');

  it('falls back to a download when native sharing is unavailable', async () => {
    const download = vi.fn();
    const outcome = await shareCard(node, { toPng, download });
    expect(outcome).toBe('downloaded');
    expect(download).toHaveBeenCalledWith('data:image/png;base64,AAAA', 'paldo-malssami.png');
  });

  it('shares the image file when native sharing is available', async () => {
    const share = vi.fn(async () => {});
    const download = vi.fn();
    const outcome = await shareCard(node, { toPng, download, share });
    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledTimes(1);
    const [file] = share.mock.calls[0] as unknown as [File];
    expect(file.name).toBe('paldo-malssami.png');
    expect(download).not.toHaveBeenCalled();
  });

  it('treats a cancelled share sheet as cancelled, not as a download', async () => {
    const share = vi.fn(async () => {
      throw new DOMException('cancelled', 'AbortError');
    });
    const download = vi.fn();
    expect(await shareCard(node, { toPng, download, share })).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });
});
