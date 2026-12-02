import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DietaryScreen } from '@gymos/app/features/dietary';
import { ToolsMacroSplit } from '@gymos/app/features/tools/tools-macro-split';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/** F5a's prop-only call-site changes (fix round 1): N6's announcing banner and N10's selected preset. */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('solito/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
  usePathname: () => '/clients/client-1/dietary',
}));

jest.mock('@gymos/app/lib/use-back-navigation', () => ({ useBackOr: () => jest.fn() }));

jest.mock('@gymos/app/features/shell/use-app-chrome', () => ({
  useAppChrome: () => ({ allowMobileTabBar: true }),
}));

// The save came back with the live plan flagged.
jest.mock('@gymos/app/api', () => ({
  useClientDetail: () => ({ isPending: false, isError: false, data: { dietaryProfile: null } }),
  usePutDietary: () => ({ isPending: false, data: { planFlagged: true }, mutate: jest.fn() }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const actionBorder = (tamaguiConfig.themes.light as { actionBorder: { val: string } }).actionBorder
  .val;

// Container roles aren't accessibility elements, so role queries skip them; walk the tree instead.
type Node = { props?: Record<string, unknown>; children?: unknown[] | null };
const textUnderRole = (role: string) => {
  const found: string[] = [];
  const walk = (node: unknown, inside: boolean): void => {
    if (typeof node === 'string') {
      if (inside) found.push(node);
      return;
    }
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((child) => walk(child, inside));
      return;
    }
    const n = node as Node;
    n.children?.forEach((child) => walk(child, inside || n.props?.role === role));
  };
  walk(screen.toJSON(), false);
  return found.join(' ');
};

describe('F5a call sites', () => {
  it('announces the flagged-plan banner on the dietary screen (N6)', async () => {
    // AppScreen pads a task footer by the bottom inset, as the root layout's provider gives it.
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
          <DietaryScreen clientId="client-1" />
        </TamaguiProvider>
      </SafeAreaProvider>,
    );
    expect(textUnderRole('status')).toContain('The published plan violates the new restrictions.');
  });

  it('borders the selected macro preset, so a hovered one never looks selected (N10)', async () => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <ToolsMacroSplit />
      </TamaguiProvider>,
    );
    // A preset's card is its label's nearest ancestor with a border.
    const card = (label: string) => {
      let node: ReturnType<typeof screen.getByText> | null = screen.getByText(label);
      const style = () => StyleSheet.flatten(node?.props.style as StyleProp<ViewStyle>);
      while (node && style()?.borderTopWidth === undefined) node = node.parent;
      return style();
    };
    // Balanced is the default pick.
    const picked = card('Balanced');
    // A hovered preset takes bg.hover on web, as the selected one does; the selection border sets them apart.
    expect(picked?.borderTopColor).toBe(actionBorder);
    expect(card('High protein')?.borderTopColor).not.toBe(picked?.borderTopColor);
  });
});
