import { render } from '@testing-library/react-native';
import { GdFarPlate, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * PR 8 pass 6, seen on the iPhone 17 simulator: iOS drops the alpha of an rgba() stop colour, so the far
 * plate's sheen (white at .06 dark, .4 light) drew as opaque white over the top of every Today token. The
 * alpha must reach the stop as stopOpacity.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockStops: Record<string, unknown>[] = [];
jest.mock('react-native-svg', () => {
  const actual = jest.requireActual<Record<string, unknown>>('react-native-svg');
  return {
    __esModule: true,
    ...actual,
    Stop: (props: Record<string, unknown>) => {
      mockStops.push(props);
      return null;
    },
  };
});

describe('GdFarPlate sheen', () => {
  beforeEach(() => {
    mockStops.length = 0;
  });

  it.each([
    ['dark', 0.06],
    ['light', 0.4],
  ] as const)('passes the %s sheen alpha as stop opacity', async (theme, opacity) => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme={theme}>
        <GdFarPlate look="glass" radius={22} />
      </TamaguiProvider>,
    );
    expect(mockStops[0]).toMatchObject({ stopColor: 'rgb(255,255,255)', stopOpacity: opacity });
    expect(mockStops[1]).toMatchObject({ stopColor: 'rgb(255,255,255)', stopOpacity: 0 });
  });
});
