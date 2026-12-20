import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { RosterRow } from '@gymos/contracts';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import { clientsLayout } from './clients-layout';
import { createClientsScrollStore } from './clients-scroll-store';
import type { useClientsScrubber as Scrubber } from './use-clients-scrubber';

const mocks = vi.hoisted(() => ({ haptic: vi.fn() }));

// The fake runtime has no store hook; the scrubber reads the list's scroll state from it.
vi.mock('react', async () => {
  const { fakeReact } = await import('../../glass-deck/fake-react-test-runtime');
  return {
    ...fakeReact,
    useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
  };
});
vi.mock('@gymos/platform', () => ({ haptic: mocks.haptic }));
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/glass-deck/gd-scrub-maths')),
  ...(await import('../../../../ui/src/glass-deck/gd-list-logic')),
  GD_SHELL: { pad: { top: 24, end: 16, bottom: 24, start: 248 }, headerHeight: 76 },
  gdBreakpoint: () => 'phone',
  gdPlateHeight: () => 92,
}));

const row = (i: number): RosterRow => ({
  id: `c${i}`,
  // Ten clients a letter: A for 0 to 9, B for 10 to 19, and so on.
  name: `${String.fromCharCode(65 + Math.floor(i / 10))} client ${i}`,
  goalPreset: 'LOSE',
  status: { code: null, needsAttention: false, daysOverdue: null },
  lastCheckInOn: '2026-12-02',
  lastAdherence: 4,
  nextDueOn: '2026-12-16',
  weightKg: 80,
  weightChangeKg: -1,
  plan: { status: 'PUBLISHED', version: 2 },
});

// iPhone 17 Pro, 151 clients in name order.
const layout = clientsLayout(402, 874, 62, 34);
const store = createClientsScrollStore();
const m = {
  layout,
  roster: { count: 151 },
  sort: 'name' as const,
  today: '2026-12-20',
  rowAt: row,
  store,
  scrollTo: vi.fn<(top: number) => void>(),
};

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  mocks.haptic.mockReset();
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

// Before the native mount the hook took the whole screen model; it takes only what it reads, so a list's own
// parts can feed it (https://vitest.dev/api/expect-typeof.html; `tsc` fails here on the old parameter).
it('the scrubber takes only the parts of the model it reads', () => {
  expectTypeOf(m).toExtend<Parameters<typeof Scrubber>[0]>();
});

describe('the native Clients scrubber haptics (design.md 7.9, shared 9.19, 10.7)', () => {
  it('ticks "step" once each time a drag brings a new letter into the bubble, and never outside a drag', async () => {
    const { useClientsScrubber } = await import('./use-clients-scrubber');
    const { useGdScrubber } = await import('../../glass-deck/use-gd-scrubber');
    const at = (scrollTop: number) => {
      store.set({ top: scrollTop, height: 151 * 68 + 400, client: layout.height });
      const s = render(() => useGdScrubber(useClientsScrubber(m)));
      commit();
      return s;
    };
    at(400);
    at(1060); // a scroll to another letter, no drag
    expect(mocks.haptic).not.toHaveBeenCalled();
    at(1060).begin(30);
    at(1060);
    expect(mocks.haptic).not.toHaveBeenCalled();
    at(1060 + 10 * 68); // ten rows on: the next letter
    at(1060 + 10 * 68 + 20); // the same letter
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
    expect(mocks.haptic).toHaveBeenCalledWith('step');
  });
});
