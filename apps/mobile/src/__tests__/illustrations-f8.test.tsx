import { isHiddenFromAccessibility, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import {
  AuthHero,
  floodlight,
  IllustrationError,
  IllustrationInboxClear,
  IllustrationNoClients,
  IllustrationNoMatches,
  IllustrationNoPlan,
  IllustrationNotFound,
  tamaguiConfig,
  TamaguiProvider,
} from '@gymos/ui';

/**
 * F8 on native (docs/revamp/20-foundation.md, the approved mock): every slot and the auth hero are
 * decorative, so screen readers skip them (rulings O52), and the slots keep the mock's two sizes.
 */
const ui = (node: ReactNode) =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {node}
    </TamaguiProvider>,
  );

const hidden = (testID: string) => screen.getByTestId(testID, { includeHiddenElements: true });

const SLOTS = {
  IllustrationNoClients,
  IllustrationNoMatches,
  IllustrationNoPlan,
  IllustrationInboxClear,
  IllustrationNotFound,
  IllustrationError,
};

describe('F8 illustration slots on native', () => {
  it.each(Object.entries(SLOTS))(
    '%s is hidden from screen readers and sized 96, or 64 compact',
    async (_name, Slot) => {
      await ui(
        <>
          <Slot testID="regular" />
          <Slot size="compact" testID="compact" />
        </>,
      );
      for (const [testID, disc] of [
        ['regular', 96],
        ['compact', 64],
      ] as const) {
        const node = hidden(testID);
        expect(isHiddenFromAccessibility(node)).toBe(true);
        // Tamagui expands the radius and the ring per side; the ring is `border.subtle` in light.
        expect(StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>)).toMatchObject({
          width: disc,
          height: disc,
          borderTopLeftRadius: disc / 2,
          borderBottomRightRadius: disc / 2,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderTopColor: floodlight.themes.light.borderSubtle,
        });
      }
    },
  );
});

describe('F8 auth hero on native', () => {
  it.each(['column', 'band'] as const)(
    'fills its box as the %s and is hidden from screen readers',
    async (variant) => {
      await ui(<AuthHero variant={variant} testID="hero" />);
      const node = hidden('hero');
      expect(isHiddenFromAccessibility(node)).toBe(true);
      expect(StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>)).toStrictEqual({
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        // Without a set size, iOS draws the art at its own 864×1152 from the top-left (review round 2).
        width: '100%',
        height: '100%',
      });
    },
  );
});
