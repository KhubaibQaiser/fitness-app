import { render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToolsNativeScreen } from '@gymos/app/features/tools-deck/tools-native-screen.native';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { withLayoutRead } from './support/layout-read';

withLayoutRead();

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/tools',
}));
// The units line's Account link navigates through Solito; this test has no navigator.
jest.mock('solito/link', () => ({
  ...jest.requireActual<object>('solito/link'),
  useLink: () => ({ onPress: jest.fn(), href: '/settings' }),
}));
const mockMe: {
  data: { unitPrefs: { weight: string; height: string; length: string } } | undefined;
} = {
  data: undefined,
};
jest.mock('@gymos/app/api', () => ({
  ...jest.requireActual<object>('@gymos/app/api'),
  useMe: () => ({ data: mockMe.data, isPending: false, isError: false, refetch: jest.fn() }),
  usePublicConfig: () => ({
    data: undefined,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};
const tree = () => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <GestureHandlerRootView>
        <ToolsNativeScreen />
      </GestureHandlerRootView>
    </TamaguiProvider>
  </SafeAreaProvider>
);
const HIDDEN = { includeHiddenElements: true } as const;
type Node = ReturnType<typeof screen.getByLabelText>;
/** A field's box in the Body row: the nearest view above its input that carries a flex basis. */
const box = (label: string): Node => {
  let n: Node | null = screen.getByLabelText(label, HIDDEN);
  while (n !== null) {
    const style: unknown = n.props.style;
    if (typeof style === 'object' && style !== null && 'flexBasis' in style) return n;
    n = n.parent;
  }
  throw new Error(`no box with a flex basis above ${label}`);
};

describe('Tools on native: the Body fields per unit set (5.5)', () => {
  it('lays each unit set out with its own fixed basis, and a units change draws new boxes, never a changed basis', async () => {
    mockMe.data = undefined; // the defaults until the profile arrives: kg and ft, in
    const { rerender } = await render(tree());
    expect(box('Height, in feet').props.style).toMatchObject({ flexBasis: '40%' });
    const weightFt = box('Weight, in kg');
    expect(weightFt.props.style).toMatchObject({ flexBasis: '40%' });
    mockMe.data = { unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' } };
    await rerender(tree());
    const weightCm = box('Weight, in kg');
    expect(weightCm.props.style).toMatchObject({ flexBasis: 92 });
    expect(box('Height, in cm').props.style).toMatchObject({ flexBasis: 92 });
    // React Native keeps a stale flex basis on a kept view (react/react-native#59741), so the row is keyed by its
    // unit set and the box must be a new view.
    expect(weightCm).not.toBe(weightFt);
    mockMe.data = undefined;
    await rerender(tree());
    expect(box('Weight, in kg').props.style).toMatchObject({ flexBasis: '40%' });
  });
});
