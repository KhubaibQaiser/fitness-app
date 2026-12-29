import { beforeEach, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import type { PlanDeckVersionRow } from './plan-deck-view';

const m = vi.hoisted<{ plan: { data: unknown; error: Error | null } }>(() => ({
  plan: { data: undefined, error: null },
}));
vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', async () => await import('../../../../ui/src/glass-deck/gd-chart-model'));
vi.mock('../../api', () => ({
  useMe: () => ({ data: undefined }),
  usePublicConfig: () => ({ data: undefined }),
  usePlan: () => ({ ...m.plan, refetch: vi.fn() }),
  usePlanResults: () => ({
    data: {
      items: [
        {
          planId: 'p2',
          progress: { change: null, pace: null },
          goal: null,
          checkIns: { done: 0, expected: 1 },
          weighIns: [],
          ratings: [],
        },
      ],
    },
  }),
}));

const { usePlanDeckVersion } = await import('./use-plan-deck-version');

const row: PlanDeckVersionRow = {
  key: 'p2',
  name: 'Version 2',
  chip: null,
  line: '',
  draft: false,
  hint: '2 Jul to 6 Aug.',
};
const hook = () => render(() => usePlanDeckVersion('c1', [row]));
const settle = () => {
  hook();
  commit();
  return hook();
};
const foods = { meals: [], items: [] };

beforeEach(() => {
  resetRuntime();
  m.plan = { data: undefined, error: null };
});

it('says that the foods are loading, then that they are there', () => {
  expect(settle().say.text).toBe('');
  hook().show('p2');
  expect(settle().say.text).toBe('Loading foods.');
  m.plan = { data: foods, error: null };
  expect(settle().say.text).toBe('Foods loaded.');
  hook().close();
  expect(settle().say.text).toBe('');
  hook().show('p2');
  expect(settle().say.text).toBe('');
});
it('says nothing when the foods are already there, and leaves a failure to its own line', () => {
  m.plan = { data: foods, error: null };
  hook().show('p2');
  expect(settle().say.text).toBe('');
  hook().close();
  m.plan = { data: undefined, error: null };
  settle();
  hook().show('p2');
  expect(settle().say.text).toBe('Loading foods.');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  m.plan = { data: undefined, error: new TypeError('Failed to fetch') };
  expect(settle().say.text).toBe('');
});
