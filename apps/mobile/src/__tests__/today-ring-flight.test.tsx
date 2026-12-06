import { act, renderHook } from '@testing-library/react-native';
import type { RingAt } from '@gymos/app/features/today-deck/use-deck-state';
import { useRingFlight } from '@gymos/app/features/today-deck/use-ring-flight.native';

/**
 * PR 8 pass 4: when the deck deals, the ring is told to fly but stays in the same view, so it gets no new
 * `onLayout`. It must still be measured, shown and landed; before this it stayed hidden for good.
 */

type Host = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

describe('native ring flight', () => {
  it('lands a flight whose ring gets no new layout', async () => {
    const onLanded = jest.fn();
    const { result, rerender } = await renderHook(
      ({ ring }: { ring: RingAt }) => useRingFlight(ring, false, onLanded),
      { initialProps: { ring: { at: 'header', fly: false, n: 0 } } },
    );
    const host: Host = { measureInWindow: (cb) => cb(300, 60, 44, 44) };
    (result.current.ref as { current: unknown }).current = host;
    // The loading ring is laid out once: its box is known.
    await act(() => result.current.onLayout());
    onLanded.mockClear();

    // The deal: a flight in the same place, and no `onLayout` follows.
    await rerender({ ring: { at: 'header', fly: true, n: 1 } });

    expect(onLanded).toHaveBeenCalledTimes(1);
  });
});
