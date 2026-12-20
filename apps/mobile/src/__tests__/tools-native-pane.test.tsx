import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import type * as Reanimated from 'react-native-reanimated';
import { ReduceMotion, withSpring } from 'react-native-reanimated';
import { ToolsNativePane } from '@gymos/app/features/tools-deck/tools-native-pane.native';
import { useToolsNativePaneResize } from '@gymos/app/features/tools-deck/use-tools-native-pane-resize.native';
import type { ToolsCalc } from '@gymos/app/features/tools-deck/use-tools-screen';
import { GD_SPRINGS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { layoutRead, withLayoutRead } from './support/layout-read';

withLayoutRead();

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Reanimated's jest mock settles every animation at once; spy on the spring to read the motion asked for.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return { ...actual, withSpring: jest.fn(actual.withSpring) };
});

const Pane = ({ calc, reduced }: { calc: ToolsCalc; reduced: boolean }) => {
  const resize = useToolsNativePaneResize(calc, reduced);
  return (
    <ToolsNativePane resize={resize} radius={28}>
      <Text>{calc}</Text>
    </ToolsNativePane>
  );
};
const tree = (calc: ToolsCalc, reduced = false) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <Pane calc={calc} reduced={reduced} />
  </TamaguiProvider>
);
/** The pane's box: three views up from its text (content, clip, glass). */
const paneBox = (calc: ToolsCalc) => {
  const glass = screen.getByText(calc).parent?.parent?.parent;
  return glass?.parent;
};
const layout = { ...GD_SPRINGS.layout, reduceMotion: ReduceMotion.Never };
beforeEach(() => jest.clearAllMocks());

describe("a Tools pane's height on a calculator change (Tools 7.3, 7.4; web resize())", () => {
  it('springs from the old height to the new one on the layout spring, then gives the pane back its natural height', async () => {
    layoutRead.height = 420;
    const { rerender } = await render(tree('tdee'));
    expect(withSpring).not.toHaveBeenCalled();
    layoutRead.height = 180;
    await rerender(tree('bmi'));
    expect(jest.mocked(withSpring).mock.calls.map(([to, cfg]) => [to, cfg])).toEqual([
      [180, layout],
    ]);
    // Reanimated's mock settles the spring at once, so its end has run: the pane is its natural height again,
    // and no longer clipped. (The held old height in the first frame is shown in the PR's frames.)
    expect(paneBox('bmi')?.props.style).toBeUndefined();
  });

  it('does nothing when the height is the same, and nothing but a change moves it', async () => {
    layoutRead.height = 300;
    const { rerender } = await render(tree('tdee'));
    await rerender(tree('tdee'));
    await rerender(tree('bmi'));
    expect(withSpring).not.toHaveBeenCalled();
  });

  it('reduced motion: a change cuts to the new height', async () => {
    layoutRead.height = 420;
    const { rerender } = await render(tree('tdee', true));
    layoutRead.height = 180;
    await rerender(tree('bmi', true));
    expect(withSpring).not.toHaveBeenCalled();
  });
});
