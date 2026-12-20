import { act, render, screen, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { DeviceEventEmitter, RefreshControl, Text, type KeyboardEvent } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GdScreenScroll } from '@gymos/app/glass-deck/gd-screen-scroll.native';
import { GdWellSection } from '@gymos/app/glass-deck/gd-well-section.native';
import { gdWellShadowNative, GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const SAFE_B = 34;
const METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: SAFE_B },
};
const wrap = (node: ReactNode) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {node}
    </TamaguiProvider>
  </SafeAreaProvider>
);
const scroller = () => screen.getByTestId('gd-screen-scroll');
// A host node's props are untyped; read one as `unknown` and compare it whole.
const propOf = (key: string): unknown => scroller().props[key];
const content = () => propOf('contentContainerStyle');

// React Native's `Keyboard` listens on the device event emitter, so a test sends iOS's events there.
const keyboard = (name: 'keyboardWillShow' | 'keyboardWillHide', height = 0) => {
  const event: KeyboardEvent = {
    duration: 250,
    easing: 'keyboard',
    endCoordinates: { height, screenX: 0, screenY: 874 - height, width: 402 },
    startCoordinates: { height: 0, screenX: 0, screenY: 874, width: 402 },
    isEventFromThisApp: true,
  };
  return act(() => {
    DeviceEventEmitter.emit(name, event);
  });
};

describe('GdScreenScroll on native (shared 9.33, O409 Q8)', () => {
  it('ends its content clear of the dock: safe area + 96, as web', async () => {
    await render(
      wrap(
        <GdScreenScroll>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(content()).toEqual([undefined, { paddingBottom: SAFE_B + 96 }]);
    expect(propOf('showsVerticalScrollIndicator')).toBe(false);
  });

  it('ends clear of a pinned bar (safe area + 12) or at its last row', async () => {
    const { rerender } = await render(
      wrap(
        <GdScreenScroll foot="bar">
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(content()).toEqual([undefined, { paddingBottom: SAFE_B + 12 }]);
    await rerender(
      wrap(
        <GdScreenScroll foot="none">
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    // Web sets no bottom space at its last row, so nothing is laid over the screen's own.
    expect(content()).toEqual([undefined, {}]);
  });

  it("a scroller that ends at its last row keeps the screen's own bottom padding (the 404)", async () => {
    await render(
      wrap(
        <GdScreenScroll foot="none" contentContainerStyle={{ paddingBottom: 12 }}>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(content()).toEqual([{ paddingBottom: 12 }, {}]);
  });

  it('while the keyboard is open a dock scroller ends 8 above it, the system inset taking the keyboard (O409 Q8)', async () => {
    await render(
      wrap(
        <GdScreenScroll>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(propOf('automaticallyAdjustKeyboardInsets')).toBe(true);
    // O461: a drag down the column takes the keyboard with it.
    expect(propOf('keyboardDismissMode')).toBe('interactive');
    await keyboard('keyboardWillShow', 336);
    expect(content()).toEqual([undefined, { paddingBottom: 8 }]);
    await keyboard('keyboardWillHide');
    expect(content()).toEqual([undefined, { paddingBottom: SAFE_B + 96 }]);
  });

  it('passes a refresh control straight to the scroll view, and has none by default', async () => {
    const { rerender } = await render(
      wrap(
        <GdScreenScroll>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(propOf('refreshControl')).toBeUndefined();
    const control = <RefreshControl refreshing={false} onRefresh={() => undefined} />;
    await rerender(
      wrap(
        <GdScreenScroll refreshControl={control}>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(propOf('refreshControl')).toBe(control);
  });

  it('a bar or none scroller leaves the keyboard to the screen', async () => {
    const { rerender } = await render(
      wrap(
        <GdScreenScroll foot="bar">
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(propOf('automaticallyAdjustKeyboardInsets')).toBe(false);
    // The screen's own keyboard handling follows events, not a drag: no interactive dismiss here.
    expect(propOf('keyboardDismissMode')).toBe('none');
    await keyboard('keyboardWillShow', 336);
    expect(content()).toEqual([undefined, { paddingBottom: SAFE_B + 12 }]);
    await rerender(
      wrap(
        <GdScreenScroll foot="none">
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(propOf('automaticallyAdjustKeyboardInsets')).toBe(false);
  });

  it('the wide scroller reaches 16 into the gutters and pads back (9.43)', async () => {
    await render(
      wrap(
        <GdScreenScroll wide>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(propOf('style')).toEqual({ marginHorizontal: -16 });
    expect(content()).toEqual([undefined, { paddingBottom: SAFE_B + 96, paddingHorizontal: 16 }]);
  });

  it("keeps the caller's content style, with the foot on top, and stays square", async () => {
    await render(
      wrap(
        <GdScreenScroll contentContainerStyle={{ gap: 12, paddingBottom: 1 }}>
          <Text>row</Text>
        </GdScreenScroll>,
      ),
    );
    expect(content()).toEqual([{ gap: 12, paddingBottom: 1 }, { paddingBottom: SAFE_B + 96 }]);
    expect(propOf('style')).toBeUndefined();
  });
});

describe('GdWellSection on native (shared 4, 9.27)', () => {
  const c = GLASS_DECK_COLORS.light;

  it('draws the well: radius 16, 12/16 padding on the phone, the well fill', async () => {
    await render(
      wrap(
        <GdWellSection icon="user" title="Body">
          <Text>inside</Text>
        </GdWellSection>,
      ),
    );
    const well = screen.getByTestId('gd-well');
    expect(well).toHaveStyle({
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: c.well,
    });
    expect(well).toHaveStyle({ boxShadow: gdWellShadowNative('light') });
    expect(screen.getByText('inside')).toBeTruthy();
  });

  it('names itself by a 12/16 heading in ink-2', async () => {
    await render(
      wrap(
        <GdWellSection icon="user" title="Body">
          <Text>inside</Text>
        </GdWellSection>,
      ),
    );
    const heading = screen.getByRole('heading');
    expect(heading).toHaveTextContent('Body');
    expect(heading).toHaveStyle({ fontSize: 12, lineHeight: 16, color: c.ink2 });
  });

  it('marks a required answer with the red asterisk 3 px after the word, hidden from VoiceOver', async () => {
    await render(
      wrap(
        <GdWellSection icon="user" title="Weight" required>
          <Text>inside</Text>
        </GdWellSection>,
      ),
    );
    const star = screen.getByText('*', { includeHiddenElements: true });
    expect(star).toHaveStyle({ color: c.flag, marginStart: -3 });
    expect(screen.queryByText('*')).toBeNull();
  });

  it('puts the status in the heading row after the title, and an action at the row end', async () => {
    await render(
      wrap(
        <GdWellSection
          icon="user"
          title="Units"
          status={<Text>Saved</Text>}
          action={<Text>Edit inputs</Text>}
        >
          <Text>inside</Text>
        </GdWellSection>,
      ),
    );
    const heading = screen.getByTestId('gd-well-heading');
    const inRow = within(heading).getAllByText(/^(Units|Saved)$/);
    expect(inRow).toHaveLength(2);
    expect(inRow[0]).toHaveTextContent('Units');
    expect(inRow[1]).toHaveTextContent('Saved');
    const row = screen.getByTestId('gd-well-hrow');
    expect(row).toHaveStyle({ flexDirection: 'row', justifyContent: 'space-between' });
    expect(within(heading).queryByText('Edit inputs')).toBeNull();
    expect(within(row).getByText('Edit inputs')).toBeTruthy();
  });

  it('draws words given as status or action in the heading style (no bare text in a view)', async () => {
    await render(
      wrap(
        <GdWellSection icon="user" title="Units" status="Saved" action="Edit">
          <Text>inside</Text>
        </GdWellSection>,
      ),
    );
    expect(screen.getByText('Saved')).toHaveStyle({ fontSize: 12, color: c.ink2 });
    expect(screen.getByText('Edit')).toHaveStyle({ fontSize: 12, color: c.ink2 });
  });
});
