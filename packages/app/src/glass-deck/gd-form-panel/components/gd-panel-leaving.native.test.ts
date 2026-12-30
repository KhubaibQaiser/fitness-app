import { isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../../../ui/src/glass-deck/gd-form-spec';

vi.mock('react-native-reanimated', () => ({ default: { View: 'AnimView' } }));
vi.mock('@gymos/ui', () => ({ GD_FORM }));
vi.mock('../use-gd-panel-leaving.native', () => ({ useGdPanelLeaving: () => ({}) }));

const element = (child: unknown) => {
  if (!isValidElement<Record<string, unknown>>(child)) throw new Error('Expected a layer element');
  return child;
};

describe('the leaving layer on native (doc 9.10)', () => {
  it('puts what it holds under a provider that says "leaving"', async () => {
    const { GdPanelLeaving } = await import('./gd-panel-leaving.native');
    const { GdLeavingContext } = await import('../../gd-leaving-context');
    const layer = element(
      GdPanelLeaving({ contentKey: 'a', outTo: -16, onLeft: () => undefined, children: 'old' }),
    );
    const provider = element(layer.props.children);
    expect(provider.type).toBe(GdLeavingContext.Provider);
    expect(provider.props.value).toBe(true);
    expect(provider.props.children).toBe('old');
  });
  it('is out of the flow at the 12 px padding, untouchable and hidden from assistive technology', async () => {
    const { GdPanelLeaving } = await import('./gd-panel-leaving.native');
    const layer = element(
      GdPanelLeaving({ contentKey: 'a', outTo: -16, onLeft: () => undefined, children: 'old' }),
    );
    expect(layer.props.pointerEvents).toBe('none');
    expect(layer.props.accessibilityElementsHidden).toBe(true);
    expect(layer.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(layer.props.style).toMatchObject([
      { position: 'absolute', start: 12, end: 12, top: 12 },
      {},
    ]);
  });
});
