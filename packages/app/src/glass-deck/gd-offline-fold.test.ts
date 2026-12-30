import { isValidElement } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ View: 'View' }));
vi.mock('@gymos/ui', () => ({
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'spring',
}));
vi.mock('./gd-offline-pill', () => ({ GdOfflinePill: 'Pill' }));

type ViewProps = { children?: unknown; style?: unknown; onLayout?: (e: LayoutChangeEvent) => void };
const view = (child: unknown) => {
  if (!isValidElement<ViewProps>(child) || child.type !== 'View')
    throw new Error('Expected an offline fold view');
  return child;
};

const { GdOfflineFold } = await import('./gd-offline-fold');
const fold = (offline: boolean, reduced = false, onHeight = vi.fn()) =>
  view(GdOfflineFold({ offline, words: 'Offline.', gap: 12, reduced, onHeight }));

const layoutEvent: LayoutChangeEvent = {
  bubbles: false,
  cancelable: false,
  currentTarget: 1,
  defaultPrevented: false,
  dispatchConfig: { registrationName: 'onLayout' },
  eventPhase: 2,
  preventDefault: () => undefined,
  isDefaultPrevented: () => false,
  stopPropagation: () => undefined,
  isPropagationStopped: () => false,
  isTrusted: true,
  nativeEvent: { layout: { x: 0, y: 0, width: 150, height: 60 } },
  persist: () => undefined,
  target: 1,
  timeStamp: 0,
  type: 'layout',
};

describe('the offline line folding in between a title and what is under it (shared 9.29)', () => {
  it('opens to the height of its words, however many rows they need', () => {
    expect(fold(true).props.style).toMatchObject({ display: 'grid', gridTemplateRows: '1fr' });
    expect(fold(true).props.style).not.toHaveProperty('height');
    expect(fold(false).props.style).toMatchObject({ gridTemplateRows: '0fr', opacity: 0 });
  });

  it('tells the screen how tall the line and its gap are', () => {
    const onHeight = vi.fn();
    const clip = view(fold(true, false, onHeight).props.children);
    const { onLayout } = view(clip.props.children).props;
    if (typeof onLayout !== 'function') throw new Error('Expected the offline layout handler');
    onLayout(layoutEvent);
    expect(onHeight).toHaveBeenCalledExactlyOnceWith(60);
  });

  it('only fades under reduced motion', () => {
    expect(fold(true, true).props.style).toMatchObject({
      transition: 'opacity 120ms, visibility 0s 0ms',
    });
  });
});
