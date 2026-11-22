import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '팔도말싸미',
    short_name: '팔도말싸미',
    description: '사투리를 쉬운 한국어와 영어로 풀이하고, 말투의 뉘앙스까지 알려 드려요.',
    start_url: '/',
    display: 'standalone',
    lang: 'ko',
    background_color: '#fffaf3',
    theme_color: '#d9622b',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
