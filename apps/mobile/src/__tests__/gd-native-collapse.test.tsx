import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { GdPressable } from '@gymos/app/glass-deck/gd-pressable.native';
import { GdSegmented } from '@gymos/app/glass-deck/gd-segmented';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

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

describe('Glass Deck controls on native', () => {
  it('a pressable does not give its content a zero basis', async () => {
    await render(
      <GdPressable accessibilityLabel="token">
        <Text>AA</Text>
      </GdPressable>,
    );
    expect(chain(screen.getByText('AA')).some((s) => s.flex === 1)).toBe(false);
  });

  it('a pressable of unset height does not grow its content into the space its parent offers (#549)', async () => {
    await render(
      <GdPressable accessibilityLabel="link" style={{ borderRadius: 12 }}>
        <Text>Forgot</Text>
      </GdPressable>,
    );
    expect(chain(screen.getByText('Forgot')).some((s) => s.flexGrow === 1)).toBe(false);
  });

  it('a pressable with a set height or minimum height fills it with its content', async () => {
    await render(
      <>
        <GdPressable accessibilityLabel="fixed" style={{ height: 56 }}>
          <Text>Fixed</Text>
        </GdPressable>
        <GdPressable accessibilityLabel="min" style={{ minHeight: 44 }}>
          <Text>Min</Text>
        </GdPressable>
      </>,
    );
    expect(chain(screen.getByText('Fixed')).some((s) => s.flexGrow === 1)).toBe(true);
    expect(chain(screen.getByText('Min')).some((s) => s.flexGrow === 1)).toBe(true);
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
