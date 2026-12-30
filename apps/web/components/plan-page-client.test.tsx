// @vitest-environment jsdom
import { act, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import Page from '../app/(coach)/(viewport)/clients/[clientId]/plan/page';

vi.mock('./client-gate', () => ({
  ClientGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@gymos/app/features/plan-deck/plan-deck-screen', () => ({
  PlanDeckScreen: ({ clientId }: { clientId: string }) => useState(clientId)[0],
}));

it('another client gets a plan page of its own, with nothing kept from the one before', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  for (const clientId of ['c1', 'c2']) {
    const params = Promise.resolve({ clientId });
    await act(async () => {
      root.render(
        <Suspense>
          <Page params={params} />
        </Suspense>,
      );
      await params;
    });
    expect(host.textContent).toBe(clientId);
  }
  act(() => root.unmount());
});
