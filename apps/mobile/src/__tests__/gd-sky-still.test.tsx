import { act, render, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { GlassDeckSky, tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { resetSkyHour } from '../../../../packages/ui/src/glass-deck/sky/sky-hour-store';
import { useSkyHour } from '../../../../packages/ui/src/glass-deck/sky/use-sky-hour.native';

/**
 * PR 8 pass 11 (ruling O237): the sky stands still. The pools carry a plain style and start no repeat; the
 * hour is read again when the app returns to the foreground, and holds otherwise.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockPools: Record<string, unknown>[] = [];
jest.mock('react-native-svg', () => {
  const actual = jest.requireActual<Record<string, unknown>>('react-native-svg');
  return {
    __esModule: true,
    ...actual,
    default: (props: Record<string, unknown>) => {
      if (props.width === 128) mockPools.push(props);
      return null;
    },
  };
});

describe('the pools', () => {
  it('start no repeat and hold plain styles', async () => {
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    const view = await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="dark">
        <GlassDeckSky />
      </TamaguiProvider>,
    );
    expect(repeat).not.toHaveBeenCalled();
    expect(mockPools.length).toBeGreaterThanOrEqual(2);
    const transforms: Record<string, unknown>[][] = [];
    const walk = (node: unknown) => {
      if (node === null || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      const n = node as {
        props?: { style?: { transform?: Record<string, unknown>[] } };
        children?: unknown;
      };
      if (n.props?.style?.transform) transforms.push(n.props.style.transform);
      walk(n.children);
    };
    walk(view.toJSON());
    expect(transforms).toHaveLength(2);
    for (const transform of transforms) {
      for (const t of transform) for (const v of Object.values(t)) expect(typeof v).toBe('number');
    }
  });
});

describe('the hour', () => {
  let listener: ((state: AppStateStatus) => void) | undefined;
  beforeEach(() => {
    jest.useFakeTimers();
    resetSkyHour();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, l) => {
      listener = l;
      return { remove: () => (listener = undefined) };
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('holds with no event and moves when the app returns to the foreground', async () => {
    jest.setSystemTime(new Date(2026, 11, 7, 9, 0));
    const { result } = await renderHook(() => useSkyHour());
    expect(result.current).toBe(9);
    jest.setSystemTime(new Date(2026, 11, 7, 18, 0));
    expect(result.current).toBe(9);
    await act(() => listener?.('background'));
    expect(result.current).toBe(9);
    await act(() => listener?.('active'));
    expect(result.current).toBe(18);
  });
});
