import { fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { DeckClient } from '@gymos/app/features/today-deck/today-deck-data';
import { deckLayout } from '@gymos/app/features/today-deck/today-deck-layout';
import { TodayStack } from '@gymos/app/features/today-deck/today-stack.native';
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
  weights: [80, 79.6],
  lastNote: null,
  earlierNotes: [{ date: '1 May', body: 'Felt strong' }],
  weighIns: [{ date: '1 May', kg: 79.6, dir: 'down', move: 1 }],
  plan: { line: 'Cut, 2,100 kcal', live: true },
});

const renderStack = async (say: (text: string) => void) => {
  const shared = { value: 0 } as never;
  await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <GestureHandlerRootView>
        <TodayStack
          layout={deckLayout(390, 844, 34)}
          env={{
            queue: [client('a', 'Ana Ruiz'), client('b', 'Ben Cole'), client('c', 'Cy Park')],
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

  it("turns the top card from its turn button and says the back's words", async () => {
    const say = jest.fn();
    await renderStack(say);
    await fireEvent.press(
      screen.getByLabelText('Turn the card over: earlier weigh-ins, notes and plan for Ana Ruiz'),
    );
    expect(say).toHaveBeenCalledWith('Ana Ruiz: earlier weigh-ins, notes and plan.');
  });
});
