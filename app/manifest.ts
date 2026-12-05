import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SafeSpace',
    short_name: 'SafeSpace',
    description: 'Confidential reporting and private evidence vault.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f4fc',
    theme_color: '#4c2889',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
