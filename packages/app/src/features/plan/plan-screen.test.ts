import type * as ReactModule from 'react';
import { expect, it, vi } from 'vitest';
import { PlanScreen } from '.';
import { PlanHiddenHeading } from './plan-hidden-heading';

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  useState: (initial: unknown) => [initial, vi.fn()],
}));
vi.mock('../../api', () => ({
  pickPreferredPlanId: () => null,
  useClientDetail: () => ({ isPending: false, isError: true, data: undefined, refetch: vi.fn() }),
  useGeneratePlan: () => ({ error: null }),
  usePlan: () => ({ isPending: true }),
}));
vi.mock('@gymos/ui', () =>
  Object.fromEntries(
    [
      'ArrowLeft',
      'Body',
      'Card',
      'ErrorState',
      'IconButton',
      'Muted',
      'PageHeader',
      'PrimaryButton',
      'SegmentedControl',
      'Text',
      'YStack',
    ].map((name) => [name, name]),
  ),
);
vi.mock('../../lib/link', () => ({ Link: 'Link' }));
vi.mock('../shell/app-screen/app-screen', () => ({ AppScreen: 'AppScreen' }));
vi.mock('./override-prompt', () => ({ OverridePrompt: 'OverridePrompt' }));
vi.mock('./plan-editor', () => ({ PlanEditor: 'PlanEditor' }));
vi.mock('./plan-skeleton', () => ({ PlanSkeleton: 'PlanSkeleton' }));

it('keeps a level 1 heading beside the error when the client fails to load (#678)', () => {
  expect(PlanScreen({ clientId: 'client-1' }).props).toMatchObject({
    children: [
      { type: PlanHiddenHeading, props: { children: 'Meal plan' } },
      { type: 'ErrorState', props: { message: 'Could not load.' } },
    ],
  });
  expect(PlanHiddenHeading({ children: 'Meal plan' }).props).toMatchObject({
    role: 'heading',
    'aria-level': 1,
  });
});
