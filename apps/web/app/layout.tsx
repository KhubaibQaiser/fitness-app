import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { type ReactNode } from 'react';
import { AppProviders } from '@gymos/app/provider';
import { parseThemeMode, THEME_MODE_KEY, themeBootstrapScript } from '@gymos/platform';
import { AuthLayer } from '../components/auth-layer';
import { NextTamaguiProvider } from '../components/next-tamagui-provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'GymOS Coach',
  description:
    'Coaching-first client management: vitals, adaptive goals, coach-reviewed meal plans.',
  manifest: '/manifest.webmanifest',
  // The sky runs under the iPhone status bar (owner, 2026-12-11, B9): `default` painted a white band that faded over
  // the headers. Headers clear it with the top safe area plus GD_STATUS_BAR_GAP.
  appleWebApp: { capable: true, title: 'GymOS Coach', statusBarStyle: 'black-translucent' },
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

const RootLayout = async ({ children }: { children: ReactNode }) => {
  const jar = await cookies();
  const initialTheme = parseThemeMode(jar.get(THEME_MODE_KEY)?.value);

  return (
    <html
      lang={LOCALE}
      dir={DIRECTION}
      suppressHydrationWarning
      {...(initialTheme !== null ? { 'data-theme': initialTheme } : {})}
      style={initialTheme !== null ? { colorScheme: initialTheme } : undefined}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript() }} />
      </head>
      <body style={{ margin: 0, WebkitFontSmoothing: 'antialiased' }}>
        <NextTamaguiProvider {...(initialTheme !== null ? { initialTheme } : {})}>
          <AppProviders>
            {children}
            <AuthLayer />
          </AppProviders>
        </NextTamaguiProvider>
      </body>
    </html>
  );
};

export default RootLayout;
