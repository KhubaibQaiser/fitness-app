import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';
import { resetRuntime } from './fake-react-test-runtime';

const rt = vi.hoisted(() => ({ leaving: false, reduced: false }));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('react-native-reanimated', () => ({
  default: { View: 'AnimView' },
  Easing: { bezier: () => 'bezier', linear: 'linear' },
  FadeIn: { duration: () => ({ easing: () => 'fade' }) },
  withTiming: (to: number) => ({ to }),
}));
vi.mock('@gymos/ui', () => ({
  GD_FORM,
  GD_MS: { reduced: 120 },
  GdIcon: 'Icon',
  gdLine: (t?: string) => (t === '' ? undefined : t),
}));
vi.mock('./gd-text', () => ({ gdText: () => ({}) }));
vi.mock('./use-gd-form-colors', () => ({
  useGdFormColors: () => ({
    c: { flag: 'flag', ink2: 'ink2' },
    reduced: rt.reduced,
    leaving: rt.leaving,
  }),
}));

type El = { type: unknown; props: Record<string, unknown> };

beforeEach(() => {
  resetRuntime();
  rt.leaving = false;
  rt.reduced = false;
});

describe('the native message line (doc 9.11)', () => {
  const error = async () => {
    const { GdFieldMessage } = await import('./gd-field-message.native');
    return GdFieldMessage({ id: 'x-m', helper: undefined, error: 'Wrong' }) as unknown as El;
  };
  it('the error arrives with its entering animation, and is a live region', async () => {
    const el = await error();
    expect(el.props.entering).toBeDefined();
    expect(el.props.accessibilityLiveRegion).toBe('polite');
  });
  it('inside the leaving copy of an exchange the error does not play its arrival again', async () => {
    rt.leaving = true;
    const el = await error();
    expect(el.props).not.toHaveProperty('entering');
  });
});
