// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '@gymos/contracts';
import {
  usePutDietaryHeld,
  useRecordVitalsHeld,
  useSaveActiveGoalHeld,
} from '../../../packages/app/src/api';

vi.mock('react-native', () => vi.importActual('react-native-web'));
afterEach(() => onlineManager.setOnline(true));

const GOAL = {
  activityLevel: 1.2,
  preset: 'MAINTAIN',
  rate: 'STANDARD',
  startWeightKg: 78,
  targetWeightKg: 78,
} as const;

it.each([
  {
    save: 'a weigh-in',
    spy: () => vi.spyOn(api.vitals, 'record'),
    useSend: () => {
      const { record } = useRecordVitalsHeld('c1');
      return () => record({ weightKg: 77 });
    },
  },
  {
    save: 'a goal',
    spy: () => vi.spyOn(api.goals, 'saveActive'),
    useSend: () => {
      const { save } = useSaveActiveGoalHeld('c1');
      return () => save(GOAL);
    },
  },
  {
    save: 'a dietary profile',
    spy: () => vi.spyOn(api.dietary, 'put'),
    useSend: () => {
      const { save } = usePutDietaryHeld('c1');
      return () =>
        save({
          restrictions: [{ type: 'RELIGIOUS', code: 'religious:halal' }],
          version: 0,
        });
    },
  },
])('$save saved with no connection fails at once instead of waiting', async ({ spy, useSend }) => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  const sent = spy().mockRejectedValue(new TypeError('Failed to fetch'));
  let send: (() => Promise<unknown>) | undefined;
  const Form = () => {
    send = useSend();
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
    send?.().catch(() => (outcome = 'failed'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(outcome).toBe('failed');
  expect(sent).toHaveBeenCalledOnce();
  act(() => root.unmount());
});
