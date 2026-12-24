import type { MetadataRoute } from 'next';
import { GLASS_DECK_COLORS } from '@gymos/ui/glass-deck-colors';

const manifest = (): MetadataRoute.Manifest => ({
  name: 'GymOS Coach',
  short_name: 'GymOS',
  description:
    'Coaching-first client management: vitals, adaptive goals, coach-reviewed meal plans.',
  start_url: '/',
  display: 'standalone',
  background_color: GLASS_DECK_COLORS.dark.base,
  theme_color: GLASS_DECK_COLORS.dark.base,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});

export default manifest;
