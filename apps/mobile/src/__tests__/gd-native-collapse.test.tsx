import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { GdFormPanel } from '@gymos/app/glass-deck/gd-form-panel/gd-form-panel.native';
import { GdPressable } from '@gymos/app/glass-deck/gd-pressable/gd-pressable.native';
import { GdSegmented } from '@gymos/app/glass-deck/gd-segmented/gd-segmented';
import { GD_FORM, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * PR 8 pass 4: on native, `flex: 1` gives a view a zero basis, so inside a parent with no set height it
 * collapses to its padding and its content spills out (the token row shrank to 24 pt and clipped its
 * tokens; the filters and the dock showed only a thin track). These views grow, but keep their content's height.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** The flattened styles from `node` up to the root. */
const chain = (node: ReturnType<typeof screen.getByText>) => {
  const styles: Record<string, unknown>[] = [];
  for (let n: typeof node | null = node; n !== null; n = n.parent) {
    const flat = StyleSheet.flatten(n.props.style as never) as Record<string, unknown> | undefined;
    styles.push(flat ?? {});
  }
  return styles;
};

/** The nearest view above `node` that reports its layout: the box the panel measures. */
const measuredBox = (node: ReturnType<typeof screen.getByText>) => {
  let n: typeof node | null = node;
  while (n !== null && typeof n.props.onLayout !== 'function') n = n.parent;
  if (n === null) throw new Error('no view above the text reports its layout');
  return n;
};

describe('Glass Deck controls on native', () => {
  it('a pressable does not give its content a zero basis', async () => {
    await render(
      <GdPressable accessibilityLabel="token">
        <Text>AA</Text>
      </GdPressable>,
    );
    expect(chain(screen.getByText('AA')).some((s) => s.flex === 1)).toBe(false);
  });

  it("a growing child cannot change the panel's measured height: after the first measure the content is out of the flow (#549)", async () => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <GdFormPanel contentKey="signin" labelledBy="title">
          <Text>Body</Text>
        </GdFormPanel>
      </TamaguiProvider>,
    );
    await fireEvent(measuredBox(screen.getByText('Body')), 'layout', {
      nativeEvent: { layout: { x: 12, y: 12, width: 346, height: 200 } },
    });
    // An absolute box with no bottom or height is measured at its content's own height (Yoga's
    // AbsoluteLayout.cpp, MaxContent), not from the panel's height: the pattern of Reanimated's accordion example.
    expect(measuredBox(screen.getByText('Body'))).toHaveStyle({
      position: 'absolute',
      top: GD_FORM.panel.padding,
      start: GD_FORM.panel.padding,
      end: GD_FORM.panel.padding,
      // Not set, so not sized from the panel.
      bottom: undefined,
      height: undefined,
      flex: undefined,
      flexGrow: undefined,
      flexBasis: undefined,
    });
  });

  it('before the first measure the content sits in the flow at the padding, so the panel is never drawn collapsed', async () => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <GdFormPanel contentKey="signin" labelledBy="title">
          <Text>Body</Text>
        </GdFormPanel>
      </TamaguiProvider>,
    );
    const box = measuredBox(screen.getByText('Body'));
    expect(box).not.toHaveStyle({ position: 'absolute' });
    expect(box).toHaveStyle({ margin: GD_FORM.panel.padding });
  });

  it('a pressable without `fill` keeps its content at its own size (#549)', async () => {
    await render(
      <GdPressable accessibilityLabel="link" style={{ borderRadius: 12 }}>
        <Text>Forgot</Text>
      </GdPressable>,
    );
    expect(chain(screen.getByText('Forgot')).some((s) => s.flexGrow === 1)).toBe(false);
  });

  it('`fill`, not the style, decides whether the content grows: a pressable sized by `flex` fills only with it', async () => {
    await render(
      <>
        <GdPressable accessibilityLabel="with" fill style={{ flex: 1 }}>
          <Text>With</Text>
        </GdPressable>
        <GdPressable accessibilityLabel="without" style={{ flex: 1 }}>
          <Text>Without</Text>
        </GdPressable>
      </>,
    );
    expect(chain(screen.getByText('With')).some((s) => s.flexGrow === 1)).toBe(true);
    expect(chain(screen.getByText('Without')).some((s) => s.flexGrow === 1)).toBe(false);
  });

  it('a segmented track does not give itself a zero basis', async () => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <GdSegmented
          label="Filters"
          items={[{ id: 'all', label: 'All' }]}
          value="all"
          onChange={() => undefined}
          variant="phoneQuiet"
        />
      </TamaguiProvider>,
    );
    expect(chain(screen.getByText('All')).some((s) => s.flex === 1)).toBe(false);
  });
});
