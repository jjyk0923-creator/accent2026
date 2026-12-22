import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'free-media · 무료 이미지·영상 찾기' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
