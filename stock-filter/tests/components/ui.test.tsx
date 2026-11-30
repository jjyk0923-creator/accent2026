// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { Disclaimer } from '@/components/Disclaimer';
import { GateBadge } from '@/components/GateBadge';
import { ScanStatus } from '@/components/ScanStatus';

afterEach(cleanup);

describe('Disclaimer', () => {
  it('states that the page is not investment advice', () => {
    const { container } = render(<Disclaimer />);
    expect(container.textContent).toContain('투자 권유가 아님');
  });
});

describe('GateBadge', () => {
  it('distinguishes pass and fail with text, not only color', () => {
    const pass = render(<GateBadge label="기사" pass />).container.textContent;
    cleanup();
    const fail = render(<GateBadge label="기사" pass={false} />).container.textContent;
    expect(pass).toContain('통과');
    expect(fail).toContain('탈락');
    expect(pass).not.toBe(fail);
  });
});

describe('ScanStatus', () => {
  it('shows the failure count for a partial run', () => {
    const { container } = render(<ScanStatus status="partial" errorCount={3} />);
    expect(container.textContent).toContain('3건');
  });

  it('shows a scan failure message for a failed run', () => {
    const { container } = render(<ScanStatus status="failed" errorCount={1} />);
    expect(container.textContent).toContain('스캔 실패');
  });

  it('shows the stored failure reason', () => {
    const { container } = render(<ScanStatus status="failed" errorCount={1} note="후보 풀 조회 실패: KIS 토큰 발급 실패 (HTTP 403)" />);
    expect(container.textContent).toContain('HTTP 403');
  });

  it('shows no warning for an ok run', () => {
    const { container } = render(<ScanStatus status="ok" errorCount={0} />);
    expect(container.textContent).toBe('');
  });
});
