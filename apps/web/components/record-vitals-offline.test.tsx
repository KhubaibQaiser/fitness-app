// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '@gymos/contracts';
import { useRecordVitalsHeld } from '../../../packages/app/src/api';

vi.mock('react-native', () => vi.importActual('react-native-web'));
afterEach(() => onlineManager.setOnline(true));

it('a weigh-in saved with no connection fails at once instead of waiting', async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  const sent = vi.spyOn(api.vitals, 'record').mockRejectedValue(new TypeError('Failed to fetch'));
  let record: ReturnType<typeof useRecordVitalsHeld>['record'] | undefined;
  const Form = () => {
    record = useRecordVitalsHeld('c1').record;
    return null;
  };
  const root = createRoot(document.createElement('div'));
  act(() =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <Form />
      </QueryClientProvider>,
    ),
  );
  onlineManager.setOnline(false);
  let outcome = 'waiting';
  await act(async () => {
    record?.({ weightKg: 77 }).catch(() => (outcome = 'failed'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(outcome).toBe('failed');
  expect(sent).toHaveBeenCalledOnce();
  act(() => root.unmount());
});
