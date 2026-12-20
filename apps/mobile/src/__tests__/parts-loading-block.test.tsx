import { render, screen } from '@testing-library/react-native';
import { useEffect, type ReactNode } from 'react';
import { Text } from 'react-native';
import { GdLoadingBlock } from '@gymos/app/glass-deck/gd-loading-block.native';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const wrap = (node: ReactNode) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {node}
  </TamaguiProvider>
);
const HIDDEN = { includeHiddenElements: true } as const;
const ROW = { flexDirection: 'row', gap: 6 } as const;

describe('GdLoadingBlock on native (Tools state 1, shared 9.8)', () => {
  it('keeps its content mounted when the numbers arrive, so a part keeps its state', async () => {
    const mounts = jest.fn();
    const Child = () => {
      useEffect(() => {
        mounts();
      }, []);
      return <Text>75</Text>;
    };
    const block = (loading: boolean) =>
      wrap(
        <GdLoadingBlock loading={loading} style={{ marginTop: 8 }} contentStyle={ROW}>
          <Child />
        </GdLoadingBlock>,
      );
    const { rerender } = await render(block(true));
    expect(screen.queryByText('75')).toBeNull();
    await rerender(block(false));
    expect(screen.getByText('75')).toBeTruthy();
    expect(mounts).toHaveBeenCalledTimes(1);
  });

  it('lays its content out the same way loading or not, in a box that keeps its place', async () => {
    const block = (loading: boolean) =>
      wrap(
        <GdLoadingBlock loading={loading} style={{ marginTop: 8 }} contentStyle={ROW}>
          <Text>75</Text>
        </GdLoadingBlock>,
      );
    const { rerender } = await render(block(true));
    const content = () => screen.getByText('75', HIDDEN).parent;
    expect(content()).toHaveStyle({ flexDirection: 'row', gap: 6, opacity: 0 });
    expect(content()?.parent).toHaveStyle({ marginTop: 8 });
    await rerender(block(false));
    expect(content()).toHaveStyle({ flexDirection: 'row', gap: 6, opacity: 1 });
    expect(content()?.parent).toHaveStyle({ marginTop: 8 });
  });
});
