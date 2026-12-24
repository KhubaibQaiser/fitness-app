import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ View: 'View' }));
vi.mock('@gymos/ui', () => ({
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'spring',
}));
vi.mock('./gd-offline-pill', () => ({ GdOfflinePill: 'Pill' }));

type El = { type: unknown; props: Record<string, unknown> };
const { GdOfflineFold } = await import('./gd-offline-fold');
const fold = (offline: boolean, reduced = false, onHeight = vi.fn()) =>
  GdOfflineFold({ offline, words: 'Offline.', gap: 12, reduced, onHeight }) as El;

describe('the offline line folding in between a title and what is under it (shared 9.29)', () => {
  it('opens to the height of its words, however many rows they need', () => {
    expect(fold(true).props.style).toMatchObject({ display: 'grid', gridTemplateRows: '1fr' });
    expect(fold(true).props.style).not.toHaveProperty('height');
    expect(fold(false).props.style).toMatchObject({ gridTemplateRows: '0fr', opacity: 0 });
  });

  it('tells the screen how tall the line and its gap are', () => {
    const onHeight = vi.fn();
    const clip = fold(true, false, onHeight).props.children as El;
    const row = clip.props.children as El;
    (row.props.onLayout as (e: object) => void)({ nativeEvent: { layout: { height: 60 } } });
    expect(onHeight).toHaveBeenCalledExactlyOnceWith(60);
  });

  it('only fades under reduced motion', () => {
    expect(fold(true, true).props.style).toMatchObject({
      transition: 'opacity 120ms, visibility 0s 0ms',
    });
  });
});
