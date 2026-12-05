import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Enat's Kitchen",
    short_name: "Enat's",
    description: 'Ethiopian recipes from the home kitchen.',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf6ee',
    theme_color: '#96392c',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
