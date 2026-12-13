import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ animate: vi.fn(), reduced: { value: false } }));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  gdAnimate: mocks.animate,
  gdSpringCurve: () => ({ durationMs: 390 }),
  gdSpringEasing: () => 'spring',
  useReducedMotion: () => mocks.reduced.value,
}));

class FakeElement {
  constructor(readonly glass: FakeElement | null = null) {}
  querySelector(selector: string) {
    return selector === '[data-gd-depth]' ? this.glass : null;
  }
}
vi.stubGlobal('Element', FakeElement);

beforeEach(() => {
  resetRuntime();
  mocks.animate.mockReset();
});

const enter = async (el: FakeElement, from = { x: 0, y: 24, scale: 1 }) => {
  const { useGdSpringEnter } = await import('./use-gd-spring-enter');
  const ref = render(() => useGdSpringEnter(from, 120));
  ref.current = el as never;
  commit();
};

describe('the spring entrance (shared 9.3, 10.5)', () => {
  it('moves the box and fades the glass itself: opacity on an ancestor would switch off its blur', async () => {
    const glass = new FakeElement();
    const box = new FakeElement(glass);
    await enter(box);
    const on = (el: FakeElement) => mocks.animate.mock.calls.filter((call) => call[0] === el);
    expect(on(box)).toHaveLength(1);
    expect(on(box)[0]?.[1]).toEqual([
      { transform: 'translate(0px,24px) scale(1)' },
      { transform: 'none' },
    ]);
    expect(on(glass)).toHaveLength(1);
    expect(on(glass)[0]?.[1]).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(on(glass)[0]?.[2]).toEqual(on(box)[0]?.[2]);
  });
  it('with no glass inside, the box carries the fade too', async () => {
    const box = new FakeElement();
    await enter(box);
    expect(mocks.animate.mock.calls.map((call): unknown => call[1])).toEqual([
      [{ transform: 'translate(0px,24px) scale(1)' }, { transform: 'none' }],
      [{ opacity: 0 }, { opacity: 1 }],
    ]);
    expect(mocks.animate.mock.calls.every((call) => call[0] === box)).toBe(true);
  });
  it('scales the box from its start scale, in place', async () => {
    const box = new FakeElement();
    await enter(box, { x: 0, y: 0, scale: 0.96 });
    expect(mocks.animate.mock.calls[0]?.[1]).toEqual([
      { transform: 'translate(0px,0px) scale(0.96)' },
      { transform: 'none' },
    ]);
  });
});
