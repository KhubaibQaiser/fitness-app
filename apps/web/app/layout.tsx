import type { Metadata, Viewport } from 'next';
import { type ReactNode } from 'react';
import { AppProviders } from '@gymos/app/provider';
import { themeBootstrapScript } from '@gymos/platform';
import { AuthLayer } from '../components/auth-layer';
import { NextTamaguiProvider } from '../components/next-tamagui-provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'GymOS Coach',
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
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#0A0A0A' },
  ],
};

// The formatters' locale (packages/app/src/lib/format). Urdu (ur-PK) turns the page right to left.
const LOCALE = 'en-PK';
const DIRECTION = LOCALE.startsWith('ur') ? 'rtl' : 'ltr';

// The theme reaches <html> only through the head script (ADR-0028 W1a): no class, data-theme or style from JSX,
// so the HTML is the same for every user and React never overwrites what the script set.
const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang={LOCALE} dir={DIRECTION} suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript() }} />
    </head>
    {/* The app inherits the theme's text colour, as it did from the theme element the provider no longer draws. */}
    <body style={{ margin: 0, WebkitFontSmoothing: 'antialiased', color: 'var(--color)' }}>
      <NextTamaguiProvider>
        <AppProviders>
          {children}
          <AuthLayer />
        </AppProviders>
      </NextTamaguiProvider>
    </body>
  </html>
);

export default RootLayout;
