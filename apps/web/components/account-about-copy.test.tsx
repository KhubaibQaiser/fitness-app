// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { AccountAboutWell } =
  await import('../../../packages/app/src/features/account/components/account-about-well/account-about-well');

it('the web About well says that an error report may be sent', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  act(() => {
    createRoot(host).render(
      <TamaguiProvider config={config} defaultTheme="light">
        <AccountAboutWell />
      </TamaguiProvider>,
    );
  });
  expect([...host.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
    'Client health data never leaves this platform. Optional AI meal naming runs on our own infrastructure; every number is computed by verified formulas, and every AI generation is audit-logged.',
    'If the app fails, your browser may send an error report to PostHog, hosted in the US. We leave names and client data out of it. PostHog receives your IP address but does not store it with the report.',
    'GymOS provides general fitness nutrition guidance, not medical advice.',
  ]);
});
