import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { GdIconButton } from '@gymos/app/glass-deck/gd-icon-button.native';
import type * as Platform from '@gymos/platform';
import { GlassDeckSurface } from '@gymos/platform';
import type * as Ui from '@gymos/ui';
import { GdFarPlate, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// GdFarPlate is far glass with its sheen and edge and no drop shadow (its own contract, 9.16); watch for it.
jest.mock('@gymos/ui', () => {
  const actual = jest.requireActual<typeof Ui>('@gymos/ui');
  return { ...actual, GdFarPlate: jest.fn(actual.GdFarPlate) };
});

// The far-glass surface every existing caller gets: watch its props.
jest.mock('@gymos/platform', () => {
  const actual = jest.requireActual<typeof Platform>('@gymos/platform');
  return { ...actual, GlassDeckSurface: jest.fn(actual.GlassDeckSurface) };
});

const wrap = (node: ReactNode) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {node}
  </TamaguiProvider>
);
const button = (flat: boolean) => (
  <GdIconButton
    name="Guides"
    seat={44}
    popup={{ open: false }}
    onPress={() => undefined}
    flat={flat}
  >
    <Text>?</Text>
  </GdIconButton>
);
beforeEach(() => jest.clearAllMocks());

describe('GdIconButton on native: the flat disc of the help button (shared 9.41)', () => {
  it("draws far glass with its drop shadow by default, with web's props (every existing caller unchanged)", async () => {
    await render(wrap(button(false)));
    expect(GdFarPlate).not.toHaveBeenCalled();
    // gd-icon-button.tsx draws `<GlassDeckSurface depth="far" radius={seat / 2} style={…}>`: the same here.
    expect(jest.mocked(GlassDeckSurface).mock.calls[0]?.[0]).toMatchObject({
      depth: 'far',
      radius: 22,
      style: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    });
  });

  it('presses, names and wraps as the web button does', async () => {
    const onPress = jest.fn();
    await render(
      wrap(
        <GdIconButton name="Toggle theme" seat={44} expanded onPress={onPress}>
          <Text>?</Text>
        </GdIconButton>,
      ),
    );
    const b = screen.getByRole('button', { name: 'Toggle theme' });
    expect(b).toBeExpanded();
    await fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the far plate, with no drop shadow, when flat, and stays a named button', async () => {
    await render(wrap(button(true)));
    expect(jest.mocked(GdFarPlate).mock.calls[0]?.[0]).toMatchObject({ radius: 22 });
    expect(screen.getByRole('button', { name: 'Guides' })).toBeTruthy();
  });
});
