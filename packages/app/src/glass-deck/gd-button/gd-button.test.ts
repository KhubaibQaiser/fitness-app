import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdButtonLook } from '../../../../ui/src/glass-deck/gd-button-look';
import { GD_BUTTON } from '../../../../ui/src/glass-deck/gd-controls-spec';
import { gdGoCanPress, gdGoState, gdGoWords } from '../../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';

// The button is read as the element tree it returns; its parts and the ui package are stood in for.
vi.mock('react', () => ({ useState: (v: unknown) => [v, () => undefined] }));
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('@gymos/platform', () => ({ GlassDeckSurface: 'Surface' }));
vi.mock('../gd-pressable/gd-pressable', () => ({ GdPressable: 'Pressable' }));
vi.mock('./components/gd-go-body/gd-go-body', () => ({ GdGoBody: 'GoBody' }));
vi.mock('./components/gd-button-ring/gd-button-ring', () => ({ GdButtonRing: 'Ring' }));
vi.mock('./use-gd-button', () => ({
  useGdButton: (kind: Parameters<typeof gdButtonLook>[0], todayRow: boolean) => ({
    look: gdButtonLook(kind, todayRow),
    lens: 'lens',
    color: 'c',
    text: {},
    reduced: false,
  }),
}));
vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'b',
  GD_BEZIER: { out: [0, 0, 1, 1] },
  GD_BUTTON,
  GD_FORM,
  GD_MS: { move: 240 },
  GdIcon: 'Icon',
  GlassDeckRecipe: 'Recipe',
  gdGoCanPress,
  gdGoState,
  gdGoWords,
}));

type El = { type: unknown; props: Record<string, unknown> };
const render = async (props: Record<string, unknown>): Promise<El> => {
  const { GdButton } = await import('./gd-button');
  return GdButton(props as never);
};

const press = vi.fn();
beforeEach(() => press.mockReset());

describe('GdButton form (doc 9.14)', () => {
  it('throws for a kind that is not the primary', async () => {
    await expect(
      render({
        kind: 'quiet',
        label: 'x',
        onPress: press,
        form: { phase: 'idle', waitingLabel: 'y' },
      }),
    ).rejects.toThrow('form is for the primary');
  });
  it('without form it is as before: its own label, its own handler, no aria-busy, no full width', async () => {
    for (const kind of ['primary', 'btn2', 'quiet']) {
      const el = await render({ kind, label: 'Go', onPress: press });
      expect(el.props['aria-label']).toBe('Go');
      expect(el.props.onPress).toBe(press);
      expect(el.props).not.toHaveProperty('aria-busy');
      expect(el.props.style).not.toHaveProperty('width');
    }
  });
  it('idle: the handler, the idle name, no aria-busy; the button is full width with 4 px extra above', async () => {
    const el = await render({
      kind: 'primary',
      label: 'Sign in',
      onPress: press,
      form: { phase: 'idle', waitingLabel: 'Signing in…' },
    });
    expect(el.props.onPress).toBe(press);
    expect(el.props['aria-label']).toBe('Sign in');
    expect(el.props).not.toHaveProperty('aria-busy');
    expect(el.props.style).toMatchObject({ width: '100%', marginTop: 4 });
  });
  it('waiting: aria-busy, named by the waiting words, a press does nothing, not dimmed', async () => {
    const el = await render({
      kind: 'primary',
      label: 'Sign in',
      onPress: press,
      form: { phase: 'waiting', waitingLabel: 'Signing in…' },
    });
    expect(el.props['aria-busy']).toBe(true);
    expect(el.props['aria-label']).toBe('Signing in…');
    (el.props.onPress as () => void)();
    expect(press).not.toHaveBeenCalled();
    expect(el.props.disabled).toBe(false);
    expect(el.props.style).not.toHaveProperty('opacity');
  });
  it('success: not busy, still named by the waiting words, a press does nothing', async () => {
    const el = await render({
      kind: 'primary',
      label: 'Sign in',
      onPress: press,
      form: { phase: 'success', waitingLabel: 'Signing in…' },
    });
    expect(el.props).not.toHaveProperty('aria-busy');
    expect(el.props['aria-label']).toBe('Signing in…');
    (el.props.onPress as () => void)();
    expect(press).not.toHaveBeenCalled();
  });
});

// The built "New client" (Clients build log 2026-12-10, fix round 4), now a size of the one primary button.
describe('GdButton header: a screen primary in its header', () => {
  const header = () =>
    render({
      kind: 'header',
      label: 'New client',
      icon: 'plus',
      role: 'link',
      hitSlopY: 2,
      onPress: press,
    });
  it('keeps the built box: 40 tall, radius 14, 10 before the plus, 14 after the words, 6 between, the lens fill', async () => {
    const el = await header();
    expect(el.props.style).toMatchObject({ height: 40, borderRadius: 14 });
    expect(el.props.contentStyle).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingStart: 10,
      paddingEnd: 14,
      borderRadius: 14,
      backgroundColor: 'lens',
    });
  });
  it("has no shadow (a column's edge would cut it) and no arrow", async () => {
    const el = await header();
    expect(el.props.contentStyle).not.toHaveProperty('boxShadow');
    const kids = ((el.props.children as El).props.children as (El | null)[]).filter(Boolean);
    expect(kids.map((k) => k?.type)).toEqual(['Icon', 'Text', 'Ring']);
  });
  it('carries its own focus ring on any screen: the mark the shared ring rule reads, and the rule', async () => {
    const el = await header();
    expect(el.props.dataSet).toEqual({ gdButtonRing: 'true' });
    const kids = (el.props.children as El).props.children as (El | null)[];
    expect(kids.some((k) => k?.type === 'Ring')).toBe(true);
    const primary = await render({ kind: 'primary', label: 'Go', onPress: press });
    expect(primary.props).not.toHaveProperty('dataSet');
  });
  it('draws the plus at the header size, and the words', async () => {
    const el = await header();
    const [icon, words] = (el.props.children as El).props.children as El[];
    expect(icon?.props).toMatchObject({ name: 'plus', use: 'headerPlus', color: 'c' });
    expect(words?.props.children).toBe('New client');
  });
  it('is a link with the touch overhang its screen gives it (44 px with the 40 px box)', async () => {
    expect((await header()).props).toMatchObject({ role: 'link', hitSlopY: 2 });
    const phone = await render({ kind: 'header', label: 'x', hitSlopY: 4, onPress: press });
    expect(phone.props).toMatchObject({ role: 'button', hitSlopY: 4 });
  });
  it('every other kind keeps even side padding and the 20 px icon', async () => {
    const el = await render({ kind: 'primary', label: 'Go', icon: 'up', onPress: press });
    expect(el.props.contentStyle).toMatchObject({ paddingHorizontal: 0 });
    expect(el.props.contentStyle).not.toHaveProperty('paddingStart');
    const [icon] = (el.props.children as El).props.children as El[];
    expect(icon?.props).toMatchObject({ name: 'up', use: 'default' });
  });
});

// The check-in's "Open WhatsApp" is a quiet button with a right arrow after its words.
describe('GdButton arrow: a trailing right arrow on a kind that has none of its own', () => {
  // Down through the far glass (quiet) and the fragment to the body's parts.
  const kids = (el: El): El[] => {
    const inner = el.props.children as El | (El | null)[];
    return Array.isArray(inner) ? (inner.filter(Boolean) as El[]) : kids(inner);
  };
  it('draws the arrow after the words when asked', async () => {
    const el = await render({ kind: 'quiet', label: 'Open WhatsApp', arrow: true, onPress: press });
    const [words, arrow] = kids(el);
    expect(words?.props.children).toBe('Open WhatsApp');
    expect((arrow?.props.children as El).props).toMatchObject({ name: 'rightArrow' });
  });
  it("a form's primary draws no arrow when bare", async () => {
    const form = { phase: 'idle', waitingLabel: 'Saving…' } as const;
    const body = async (bare: boolean) =>
      (await render({ kind: 'primary', label: 'Save vitals', form, bare, onPress: press })).props
        .children as El;
    expect((await body(true)).props.arrow).toBeNull();
    expect((await body(false)).props.arrow).not.toBeNull();
  });
  it('leaves every kind as it was without the prop', async () => {
    const quiet = await render({ kind: 'quiet', label: 'x', onPress: press });
    expect(kids(quiet).map((k) => k.type)).toEqual(['Text']);
    const primary = await render({ kind: 'primary', label: 'x', onPress: press });
    expect(kids(primary).map((k) => k.type)).toEqual(['Text', 'View']);
  });
});
