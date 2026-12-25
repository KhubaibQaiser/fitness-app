import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import { brandBootstrapScript, themeBootstrapScript } from '@gymos/platform';
import { GLASS_DECK_COLORS } from '@gymos/ui/glass-deck-colors';
import { AuthLayer } from '../components/auth-layer';
import { BrandSplash } from '../components/brand-splash';
import { NextTamaguiProvider } from '../components/next-tamagui-provider';
import { TenantBrandSync } from '../components/tenant-brand-sync';
import { WebAppProviders } from '../components/web-app-providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'GymOS Coach', template: '%s | GymOS Coach' },
  description:
    'Coaching-first client management: vitals, adaptive goals, coach-reviewed meal plans.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'GymOS Coach', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Installed to the home screen, the shell's glass bars pad by the safe-area insets (F6 requirement 2).
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: GLASS_DECK_COLORS.light.base },
    { media: '(prefers-color-scheme: dark)', color: GLASS_DECK_COLORS.dark.base },
  ],
};

// The formatters' locale (packages/app/src/lib/format). Urdu (ur-PK) turns the page right to left.
const LOCALE = 'en-PK';
const DIRECTION = LOCALE.startsWith('ur') ? 'rtl' : 'ltr';

// The theme and the stored tenant brand reach <html> only through the head script (ADR-0028 W1a, W4b): no class,
// data-theme or style from JSX, so the HTML is the same for every user and React never overwrites what the script set.
const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang={LOCALE} dir={DIRECTION} suppressHydrationWarning>
    <head>
      <script
        dangerouslySetInnerHTML={{ __html: themeBootstrapScript() + brandBootstrapScript() }}
      />
    </head>
    {/* The app inherits the theme's text colour, as it did from the theme element the provider no longer draws. */}
    <body style={{ margin: 0, WebkitFontSmoothing: 'antialiased', color: 'var(--color)' }}>
      <BrandSplash />
      <NextTamaguiProvider>
        <WebAppProviders>
          {children}
          <AuthLayer />
          {/* It reads the pathname, URL data on a `[clientId]` route: under Suspense so that route keeps a static
              shell (ADR-0028 W4). It draws nothing. */}
          <Suspense fallback={null}>
            <TenantBrandSync />
          </Suspense>
        </WebAppProviders>
      </NextTamaguiProvider>
    </body>
  </html>
);

export default RootLayout;
