import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdButtonLook } from '../../../ui/src/glass-deck/gd-button-look';
import { GD_BUTTON } from '../../../ui/src/glass-deck/gd-controls-spec';
import { gdGoCanPress, gdGoState, gdGoWords } from '../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';

// The button is read as the element tree it returns; its parts and the ui package are stood in for.
vi.mock('react', () => ({ useState: (v: unknown) => [v, () => undefined] }));
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('@gymos/platform', () => ({ GlassDeckSurface: 'Surface' }));
vi.mock('./gd-pressable', () => ({ GdPressable: 'Pressable' }));
vi.mock('./gd-go-body', () => ({ GdGoBody: 'GoBody' }));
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
