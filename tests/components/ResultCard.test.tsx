// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ResultCard } from '@/components/ResultCard';
import type { TranslationResult } from '@/translate/schema';

afterEach(cleanup);

const base: TranslationResult = {
  easyKo: '저기, 그거 좀 갖다주세요.',
  en: 'Hey, could you bring me that thing?',
  region: 'jeolla',
  regionConfidence: 0.9,
  candidates: ['jeolla'],
  isStandard: false,
  words: [
    { surface: '거시기', meaning: '그것', sourceEntryId: 'jeolla-001', estimated: false },
    { surface: '쪼까', meaning: '조금', sourceEntryId: null, estimated: true },
  ],
  nuance: { warmth: 4, formality: 2, summary: '친근하게 부탁하는 말투예요.' },
  sources: { 'jeolla-001': 'manual-draft' },
};

describe('ResultCard', () => {
  it('shows the source name for sourced words and an estimate badge for the rest', () => {
    render(<ResultCard result={base} />);
    expect(screen.getByText('manual-draft')).toBeInTheDocument();
    expect(screen.getAllByText('추정')).toHaveLength(1);
  });

  it('shows both translations and the nuance summary', () => {
    render(<ResultCard result={base} />);
    expect(screen.getByText('저기, 그거 좀 갖다주세요.')).toBeInTheDocument();
    expect(screen.getByText('Hey, could you bring me that thing?')).toBeInTheDocument();
    expect(screen.getByText('친근하게 부탁하는 말투예요.')).toBeInTheDocument();
  });

  it('says the text looks standard and hides the word list for standard Korean', () => {
    render(<ResultCard result={{ ...base, isStandard: true, words: [], region: null, candidates: [] }} />);
    expect(screen.getByText(/표준어로 보여요/)).toBeInTheDocument();
    expect(screen.queryByText('단어 풀이')).not.toBeInTheDocument();
  });

  it('lists candidate regions when the region is uncertain', () => {
    render(<ResultCard result={{ ...base, region: null, regionConfidence: 0.2, candidates: ['jeolla', 'gyeongsang'] }} />);
    expect(screen.getByText(/지역을 확실히 알기 어려워요/)).toBeInTheDocument();
    expect(screen.getByText(/전라/)).toBeInTheDocument();
    expect(screen.getByText(/경상/)).toBeInTheDocument();
  });

  it('shows the misunderstanding warning only when a caution exists', () => {
    const { rerender } = render(<ResultCard result={base} />);
    expect(screen.queryByText('이럴 땐 조심!')).not.toBeInTheDocument();
    rerender(<ResultCard result={{ ...base, caution: '화난 말이 아니에요.' }} />);
    expect(screen.getByText('이럴 땐 조심!')).toBeInTheDocument();
    expect(screen.getByText('화난 말이 아니에요.')).toBeInTheDocument();
  });
});
