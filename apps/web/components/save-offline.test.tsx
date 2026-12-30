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
  useSaveBirthDateHeld,
} from '../../../packages/app/src/api';
import type { FailedSave } from '../../../packages/app/src/api/failed-save';
import { useRouteTestModel } from './use-route-test-model';

vi.mock('react-native', () => vi.importActual('react-native-web'));
afterEach(() => onlineManager.setOnline(true));

const GOAL = {
  activityLevel: 1.2,
  preset: 'MAINTAIN',
  rate: 'STANDARD',
  startWeightKg: 78,
  targetWeightKg: 78,
} as const;
const FAILED: FailedSave = {
  words: { failed: 'Not saved.', saved: 'Saved.' },
  place: { name: 'client', href: '/clients/c1' },
  isRepeatSafe: false,
};
const SENT = { isHere: () => true };
const onSaved = () => undefined;

it.each([
  {
    save: 'a weigh-in',
    spy: () => vi.spyOn(api.vitals, 'record'),
    useSend: () =>
      useRecordVitalsHeld('c1', { send: ({ record }) => record({ weightKg: 77 }), onSaved }, FAILED)
        .save,
  },
  {
    save: 'a goal',
    spy: () => vi.spyOn(api.goals, 'saveActive'),
    useSend: () =>
      useSaveActiveGoalHeld('c1', { send: ({ save }) => save(GOAL), onSaved }, FAILED).save,
  },
  {
    save: 'a dietary profile',
    spy: () => vi.spyOn(api.dietary, 'put'),
    useSend: () =>
      usePutDietaryHeld(
        'c1',
        {
          send: ({ save }) =>
            save({ restrictions: [{ type: 'RELIGIOUS', code: 'religious:halal' }], version: 0 }),
          onSaved,
        },
        FAILED,
      ).save,
  },
  {
    save: 'a date of birth',
    spy: () => vi.spyOn(api.clients, 'update'),
    useSend: () =>
      useSaveBirthDateHeld('c1', { send: ({ save }) => save('1990-12-20'), onSaved }, FAILED).save,
  },
])('$save saved with no connection fails at once instead of waiting', async ({ spy, useSend }) => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  const sent = spy().mockRejectedValue(new TypeError('Failed to fetch'));
  type Save = ReturnType<typeof useSend>;
  let send: Save | undefined;
  const capture = (save: Save) => {
    send = save;
  };
  const Form = () => {
    useRouteTestModel(useSend(), capture);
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
    send?.(SENT).catch(() => (outcome = 'failed'));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(outcome).toBe('failed');
  expect(sent).toHaveBeenCalledOnce();
  act(() => root.unmount());
});
