import { type ReactNode } from 'react';
import { NextTamaguiClientProvider } from './next-tamagui-provider-client';

/**
 * Server half. It reads nothing: the head script sets the theme mode on <html> before paint (ADR-0028 W1a) and
 * puts the last stored tenant brand on app routes, and `TenantBrandSync` reads the brand after load (W4b), so
 * neither a render nor the build waits on the API.
 */
export const NextTamaguiProvider = ({ children }: { children: ReactNode }) => (
  <NextTamaguiClientProvider>{children}</NextTamaguiClientProvider>
);
