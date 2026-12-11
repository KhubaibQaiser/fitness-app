import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientPageMove } from './client-page-move';

// `@gymos/ui` loads react-native, which the node runner cannot parse; the move needs only these two exports.
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/glass-deck/gd-open-move')),
  gdSpringEasing: () => 'linear',
}));

/** Like a browser's DOMRect: the data is not an own enumerable field, so `{ ...rect }` copies none of it. */
class FakeRect {
  constructor(x: number, y: number, width: number, height: number) {
    Object.defineProperty(this, 'v', { value: [x, y, width, height] });
  }
  private get v(): number[] {
    return (this as unknown as { v: number[] }).v;
  }
  get x() {
    return this.v[0];
  }
  get y() {
    return this.v[1];
  }
  get width() {
    return this.v[2];
  }
  get height() {
    return this.v[3];
  }
  get left() {
    return this.x;
  }
  get top() {
    return this.y;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('clientPageMove', () => {
  it.each(['open', 'back'] as const)(
    'runs %s when the pane is measured as a DOMRect (phone)',
    (dir) => {
      vi.stubGlobal('getComputedStyle', () => ({ direction: 'ltr' }));
      const animate = vi.fn(() => ({ finished: Promise.resolve() }));
      const pane = {
        parentElement: { getBoundingClientRect: () => new FakeRect(0, 0, 390, 844) },
        getBoundingClientRect: () => new FakeRect(16, 8, 358, 700),
        animate,
      };
      const row = { x: 16, y: 200, width: 358, height: 72 };

      expect(() =>
        clientPageMove(pane as never, { animate: vi.fn() } as never, row, dir),
      ).not.toThrow();
      expect(animate).toHaveBeenCalled();
    },
  );
});
