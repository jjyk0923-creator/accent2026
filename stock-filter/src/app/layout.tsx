import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { Disclaimer } from '@/components/Disclaimer';

export const metadata: Metadata = { title: '종목필터', description: '기사·차트·수급 세 관문을 통과한 종목 (개인용)' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <main>
          <nav>
            <Link href="/">후보</Link>
            <Link href="/history">이력</Link>
          </nav>
          {children}
          <Disclaimer />
        </main>
      </body>
    </html>
  );
}
