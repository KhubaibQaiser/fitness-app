import { describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('react-native-reanimated', () => ({ default: { View: 'AnimView' } }));
vi.mock('@gymos/ui', () => ({ GD_FORM }));
vi.mock('./use-gd-panel-leaving.native', () => ({ useGdPanelLeaving: () => ({}) }));

type El = { type: unknown; props: Record<string, unknown> };

describe('the leaving layer on native (doc 9.10)', () => {
  it('puts what it holds under a provider that says "leaving"', async () => {
    const { GdPanelLeaving } = await import('./gd-panel-leaving.native');
    const { GdLeavingContext } = await import('./gd-leaving-context');
    const layer = GdPanelLeaving({
      contentKey: 'a',
      outTo: -16,
      onLeft: () => undefined,
      children: 'old',
    }) as unknown as El;
    const provider = layer.props.children as El;
    expect(provider.type).toBe(GdLeavingContext.Provider);
    expect(provider.props.value).toBe(true);
    expect(provider.props.children).toBe('old');
  });
  it('is out of the flow at the 12 px padding, untouchable and hidden from assistive technology', async () => {
    const { GdPanelLeaving } = await import('./gd-panel-leaving.native');
    const layer = GdPanelLeaving({
      contentKey: 'a',
      outTo: -16,
      onLeft: () => undefined,
      children: 'old',
    }) as unknown as El;
    expect(layer.props.pointerEvents).toBe('none');
    expect(layer.props.accessibilityElementsHidden).toBe(true);
    expect(layer.props.importantForAccessibility).toBe('no-hide-descendants');
    const style = (layer.props.style as Record<string, unknown>[])[0];
    expect(style).toMatchObject({ position: 'absolute', start: 12, end: 12, top: 12 });
  });
});
