import type { MetadataRoute } from 'next';

const manifest = (): MetadataRoute.Manifest => ({
  name: 'GymOS Coach',
  short_name: 'GymOS',
  description:
    'Coaching-first client management: vitals, adaptive goals, coach-reviewed meal plans.',
  start_url: '/',
  display: 'standalone',
  // The light sky's base (GLASS_DECK_COLORS.light.base, ADR-0025): the splash and Android's bar match the sky.
  background_color: '#e4eceb',
  theme_color: '#e4eceb',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
});

export default manifest;
