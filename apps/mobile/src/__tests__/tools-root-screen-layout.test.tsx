import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { rootScreenLayout } from '../coach-shell/root-screen-layout';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const draw = (name: string) => {
  const Layout = rootScreenLayout('tools/index');
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <Layout route={{ name }}>
          <Text>screen</Text>
        </Layout>
      </TamaguiProvider>
    </SafeAreaProvider>,
  );
};

describe('a rebuilt root on the tab sky, the rest on the canvas panel (O409, 9.33)', () => {
  it('gives the stack the same layout for the same root on every call', () => {
    expect(rootScreenLayout('tools/index')).toBe(rootScreenLayout('tools/index'));
    expect(rootScreenLayout('tools/index')).not.toBe(rootScreenLayout('clients/index'));
  });

  it('stands the root on no panel', async () => {
    await draw('tools/index');
    expect(screen.getByText('screen')).toBeTruthy();
    expect(screen.queryByTestId('canvas-panel')).toBeNull();
  });

  it('keeps every other screen on the canvas panel above the dock', async () => {
    await draw('tools/targets');
    expect(screen.getByTestId('canvas-panel')).toBeTruthy();
  });
});
