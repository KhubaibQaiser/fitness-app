import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { TodayStack } from '@gymos/app/features/today-deck/components/today-stack/today-stack.native';
import { TodayWells } from '@gymos/app/features/today-deck/components/today-wells';
import type { DeckClient } from '@gymos/app/features/today-deck/today-deck-data';
import { deckLayout } from '@gymos/app/features/today-deck/today-deck-layout';
import type { DeckMove } from '@gymos/app/features/today-deck/use-deck-state';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * PR 8 pass 3: the native stack draws the top card and the ones behind it, and the turn button turns the
 * top card (the live line says which side shows). Jest has no UI thread: the motion is the device run's.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const client = (id: string, name: string): DeckClient => ({
  id,
  name,
  kind: 'due',
  days: 2,
  figure: null,
  reason: 'Weekly check-in is due',
  peek: 'Due',
  href: `/clients/${id}`,
  startsCheckIn: true,
  weights: [
    { kg: 80, date: '1 May' },
    { kg: 79.6, date: '8 May' },
  ],
  unit: 'kg',
  lastNote: null,
  earlierNotes: [{ date: '1 May', body: 'Felt strong' }],
  weighIns: [{ date: '1 May', weight: '79.6 kg', dir: 'down', move: 1 }],
  plan: { line: 'Cut, 2,100 kcal', live: true },
});

const renderStack = async (say: (text: string) => void, first: Partial<DeckClient> = {}) => {
  const shared = { value: 0 } as never;
  await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <GestureHandlerRootView>
        <TodayStack
          layout={deckLayout(390, 844, 34)}
          env={{
            queue: [
              { ...client('a', 'Ana Ruiz'), ...first },
              client('b', 'Ben Cole'),
              client('c', 'Cy Park'),
            ],
            move: { kind: 'other', n: 0 },
            moment: null,
            entrance: 1,
            reduced: false,
            busy: false,
            ring: { current: null },
            drag: { lightX: shared, lightY: shared, act: shared, skip: shared },
            act: jest.fn(),
            skip: jest.fn(),
            jump: jest.fn(),
            say,
          }}
        />
      </GestureHandlerRootView>
    </TamaguiProvider>,
  );
};

describe('the native Today stack', () => {
  it('draws the top card and the cards behind it', async () => {
    await renderStack(jest.fn());
    // Each name is drawn on both sides of its card, and the cards behind are hidden from screen readers.
    for (const name of ['Ana Ruiz', 'Ben Cole', 'Cy Park']) {
      expect(screen.getAllByText(name, { includeHiddenElements: true }).length).toBeGreaterThan(0);
    }
  });

  it('shows a formatted note as its words, never its tags (B37)', async () => {
    await renderStack(jest.fn(), {
      lastNote: { date: '5 Dec', body: '<p></p><p>Slept <b>badly</b> &amp; tired</p>' },
    });
    expect(screen.getByText('Last note, 5 Dec.')).toBeTruthy();
    expect(screen.getByText('Slept badly & tired')).toBeTruthy();
    expect(screen.queryByText(/<p>/, { includeHiddenElements: true })).toBeNull();
  });

  it('shows an earlier note as its words, never its tags (B37)', async () => {
    const earlierNotes = [{ date: '4 Dec', body: '<ul><li>Walk</li><li>Sleep by 11</li></ul>' }];
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <TodayWells client={{ ...client('a', 'Ana Ruiz'), earlierNotes }} bp="phone" back />
      </TamaguiProvider>,
    );
    expect(screen.getByText('Walk\nSleep by 11')).toBeTruthy();
  });

  // PR 8 pass 8: a skip throws the card and deals a fresh one, as the prototype's `fling()` and `renderStack`.
  // Jest's Reanimated mock keeps no shared value between renders and lands every timing at once, and the
  // drag cannot be driven here, so these check identity: the thrown card is never the one that comes back.
  describe('a skip gives the card a new identity', () => {
    const NAMES: Record<string, string> = {
      a: 'Ana Ruiz',
      b: 'Ben Cole',
      c: 'Cy Park',
      d: 'Di Moss',
      e: 'Ed Lane',
    };
    const env = (ids: string, move: DeckMove) => ({
      queue: ids.split(',').map((id) => client(id, NAMES[id] ?? id)),
      move,
      moment: null,
      entrance: 1,
      reduced: false,
      busy: false,
      ring: { current: null },
      drag: { lightX: { value: 0 }, lightY: { value: 0 }, act: { value: 0 }, skip: { value: 0 } },
      act: jest.fn(),
      skip: jest.fn(),
      jump: jest.fn(),
      say: jest.fn(),
    });
    const tree = (e: ReturnType<typeof env>) => (
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <GestureHandlerRootView>
          <TodayStack layout={deckLayout(390, 844, 34)} env={e as never} />
        </GestureHandlerRootView>
      </TamaguiProvider>
    );
    const anaCards = () =>
      screen.queryAllByLabelText(/for Ana Ruiz$/, { includeHiddenElements: true }).length;
    const skipA = { kind: 'skip', id: 'a', speed: 0, slope: 0, n: 1 } as const;

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('three clients: the skipped card is thrown while a fresh one waits at the back', async () => {
      const view = await render(tree(env('a,b,c', { kind: 'other', n: 0 })));
      const one = anaCards();
      await view.rerender(tree(env('b,c,a', skipA)));
      expect(anaCards()).toBe(one * 2);
      await act(() => jest.advanceTimersByTime(1000));
      expect(anaCards()).toBe(one);
    });

    it('five clients: a step back within the throw brings up a fresh card, not the thrown one', async () => {
      const view = await render(tree(env('a,b,c,d,e', { kind: 'other', n: 0 })));
      const one = anaCards();
      await view.rerender(tree(env('b,c,d,e,a', skipA)));
      await view.rerender(tree(env('a,b,c,d,e', { kind: 'other', n: 2 })));
      expect(anaCards()).toBe(one * 2);
      await act(() => jest.advanceTimersByTime(1000));
      expect(anaCards()).toBe(one);
    });
  });

  it("turns the top card from its turn button and says the back's words", async () => {
    const say = jest.fn();
    await renderStack(say);
    await fireEvent.press(
      screen.getByLabelText('Turn the card over: earlier weigh-ins, notes and plan for Ana Ruiz'),
    );
    expect(say).toHaveBeenCalledWith('Ana Ruiz: earlier weigh-ins, notes and plan.');
  });
});
