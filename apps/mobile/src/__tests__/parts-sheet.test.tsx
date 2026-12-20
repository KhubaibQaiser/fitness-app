import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GdSheet } from '@gymos/app/glass-deck/gd-sheet.native';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};
const wrap = (node: ReactNode) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {node}
    </TamaguiProvider>
  </SafeAreaProvider>
);

describe('GdSheet on native: the close button beside the title (Tools 5.11)', () => {
  it('draws a 44 round close button named by closeName, which closes the sheet', async () => {
    const onClose = jest.fn();
    await render(
      wrap(
        <GdSheet open onClose={onClose} title="Guides" closeName="Close guides">
          <Text>inside</Text>
        </GdSheet>,
      ),
    );
    const close = screen.getByRole('button', { name: 'Close guides' });
    expect(close).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByRole('header', { name: 'Guides' })).toBeTruthy();
    await fireEvent.press(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('draws no close button without closeName', async () => {
    await render(
      wrap(
        <GdSheet open onClose={() => undefined} title="Sign out">
          <Text>inside</Text>
        </GdSheet>,
      ),
    );
    expect(screen.queryByRole('button', { name: /^Close/ })).toBeNull();
  });
});
