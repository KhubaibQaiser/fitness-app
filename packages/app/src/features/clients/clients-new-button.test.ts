import { describe, expect, it, vi } from 'vitest';

// The button is read as the element tree it returns; its parts and the ui package are stood in for.
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('../../glass-deck/gd-pressable', () => ({ GdPressable: 'Pressable' }));
vi.mock('./clients-type', () => ({ clientsText: () => ({}) }));
vi.mock('@gymos/ui', () => ({
  GdIcon: 'Icon',
  GLASS_DECK_COLORS: {
    light: { lens: '#101010', onLens: '#ffffff', ink: 'ink' },
    dark: { lens: '#f0f0f0', onLens: '#0c1f23', ink: 'ink' },
  },
}));

type El = { type: unknown; props: Record<string, unknown> };
const { ClientsNewButton } = await import('./clients-new-button');
const render = (theme: 'light' | 'dark', phone = false): El =>
  ClientsNewButton({ theme, phone, onPress: () => undefined });

describe('"New client" is the screen\'s primary (ruled 2026-12-10: solid lens, no accent; shared 9.2)', () => {
  it.each([
    ['light', '#101010', '#ffffff'],
    ['dark', '#f0f0f0', '#0c1f23'],
  ] as const)('%s: the lens fill, the icon and the words in on-lens', (theme, lens, onLens) => {
    const el = render(theme);
    expect(el.props.contentStyle).toMatchObject({ backgroundColor: lens });
    const [icon, words] = el.props.children as El[];
    expect(icon?.props).toMatchObject({ name: 'plus', use: 'headerPlus', color: onLens });
    expect(words?.props.style).toContainEqual({ color: onLens });
  });
  it("has no shadow: the phone column's edge would cut the primary's", () => {
    expect(render('light').props.contentStyle).not.toHaveProperty('boxShadow');
  });
  it('keeps its box: 40 tall, radius 14, 10 before the plus and 14 after the words, 6 between', () => {
    expect(render('light').props.contentStyle).toMatchObject({
      height: 40,
      borderRadius: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingStart: 10,
      paddingEnd: 14,
    });
  });
  it('desktop: a 44 px target (2 px of touch above and below), and it stays a link', () => {
    expect(render('light').props).toMatchObject({ hitSlopY: 2, role: 'link' });
  });
  it("phone: 4 px of touch, since the column's top edge cuts what is above the button (40 + 4 below = 44)", () => {
    expect(render('light', true).props).toMatchObject({ hitSlopY: 4 });
  });
});
