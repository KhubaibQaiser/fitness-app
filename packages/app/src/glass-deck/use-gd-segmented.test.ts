import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeKey, thumbPlace } from '../../../ui/src/glass-deck/gd-thumb-maths';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  activeKey,
  thumbPlace,
  isRtl: () => false,
  useGlassDeckMode: () => 'light',
}));

beforeEach(() => {
  resetRuntime();
  // The next frame comes at once: `jump` is over unless a later commit starts it again.
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
    run();
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});

type Box = [number, number, number, number];
/** A track as the DOM gives it: its width and its buttons' boxes inside it, in order. */
const track = (width: number, boxes: Box[]) => ({
  offsetWidth: width,
  querySelectorAll: () =>
    boxes.map(([offsetLeft, offsetTop, offsetWidth, offsetHeight]) => ({
      offsetLeft,
      offsetTop,
      offsetWidth,
      offsetHeight,
    })),
});

const DOCK: Box[] = [
  [4, 4, 70, 56],
  [74, 4, 70, 56],
];
const SIDEBAR: Box[] = [
  [12, 84, 192, 48],
  [12, 136, 192, 48],
];

describe("a segmented control's thumb on its first frame (9.1; 9.33's 1024 switch)", () => {
  it('is on the current item before the first paint, with no transition', async () => {
    const { useGdSegmented } = await import('./use-gd-segmented');
    const read = () => render(() => useGdSegmented(['a', 'b'], 'a'));
    read().track.current = track(216, SIDEBAR) as never;
    commit();
    const first = read();
    expect(first.place).toMatchObject({ x: 12, y: 84, width: 192, height: 48, opacity: 1 });
    expect(first.jump).toBe(true);
  });

  it('follows the layout when it changes under it (the dock becomes the sidebar), with no transition', async () => {
    const { useGdSegmented } = await import('./use-gd-segmented');
    const read = () => render(() => useGdSegmented(['a', 'b'], 'b'));
    const hook = read();
    hook.track.current = track(358, DOCK) as never;
    commit();
    expect(read().place).toMatchObject({ x: 74, y: 4, width: 70, height: 56 });
    commit();
    read();
    commit();
    expect(read().jump).toBe(false);
    hook.track.current = track(216, SIDEBAR) as never;
    read();
    commit();
    const after = read();
    expect(after.place).toMatchObject({ x: 12, y: 136, width: 192, height: 48 });
    expect(after.jump).toBe(true);
  });
});
