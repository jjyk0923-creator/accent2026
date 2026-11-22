import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '팔도말싸미 – 사투리 번역기',
  description: '사투리를 쉬운 한국어와 영어로 풀이하고, 말투의 뉘앙스까지 알려 드려요.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
