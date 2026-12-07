import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { GdAvatarToken, GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * PR 8 pass 6, seen on the iPhone 17 simulator: on the cleared day the done token stayed a solid lens disc.
 * Reanimated lets an animated style's opacity win over a static one on the same view, so the quiet token's
 * `opacity: 0` must sit on a view of its own, around the lens, not beside the lens's animated style.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

type Json = { props?: { style?: unknown }; children?: unknown[] | null };
const flat = (n: Json) =>
  (StyleSheet.flatten(n.props?.style as never) ?? {}) as Record<string, unknown>;

/** Each node whose own style has `backgroundColor`, with its ancestors. */
const find = (n: unknown, color: string, up: Json[] = [], out: [Json, Json[]][] = []) => {
  if (n === null || typeof n !== 'object') return out;
  if (Array.isArray(n)) {
    n.forEach((c) => find(c, color, up, out));
    return out;
  }
  const node = n as Json;
  if (flat(node).backgroundColor === color) out.push([node, up]);
  (node.children ?? []).forEach((c) => find(c, color, [...up, node], out));
  return out;
};

describe('GdAvatarToken quiet', () => {
  it('hides the lens from a wrapper view, not from the lens view itself', async () => {
    const view = await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <GdAvatarToken name="Demo client" size="phone" state="done" quiet look="glass" />
      </TamaguiProvider>,
    );
    // No badge, so the only lens-coloured view is the disc's lens.
    const hits = find(view.toJSON(), GLASS_DECK_COLORS.light.lens);
    expect(hits).toHaveLength(1);
    const [hit] = hits;
    if (!hit) throw new Error('no lens-coloured view found');
    const [lens, ancestors] = hit;
    const own = Array.isArray(lens.props?.style) ? lens.props.style : [lens.props?.style];
    expect(own).not.toContainEqual({ opacity: 0 });
    expect(ancestors.some((a) => flat(a).opacity === 0)).toBe(true);
  });
});
