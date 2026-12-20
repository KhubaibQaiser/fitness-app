import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { GdIconButton } from '@gymos/app/glass-deck/gd-icon-button.native';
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
beforeEach(() => jest.mocked(GdFarPlate).mockClear());

describe('GdIconButton on native: the flat disc of the help button (shared 9.41)', () => {
  it('draws far glass with its drop shadow by default', async () => {
    await render(wrap(button(false)));
    expect(GdFarPlate).not.toHaveBeenCalled();
  });

  it('draws the far plate, with no drop shadow, when flat, and stays a named button', async () => {
    await render(wrap(button(true)));
    expect(jest.mocked(GdFarPlate).mock.calls[0]?.[0]).toMatchObject({ radius: 22 });
    expect(screen.getByRole('button', { name: 'Guides' })).toBeTruthy();
  });
});
