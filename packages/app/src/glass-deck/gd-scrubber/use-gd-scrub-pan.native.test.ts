import { describe, expect, it, vi } from 'vitest';

type PanConfig = {
  enabled: boolean;
  runOnJS: boolean;
  minDistance: number;
  onBegin: (e: { y: number }) => void;
  onUpdate: (e: { translationY: number }) => void;
  onFinalize: () => void;
};
const mocks = vi.hoisted((): { config: { value: PanConfig | null } } => ({
  config: { value: null },
}));

vi.mock('react-native-gesture-handler', () => ({
  usePanGesture: (config: PanConfig) => {
    mocks.config.value = config;
    return config;
  },
}));

const handlers = () => ({ begin: vi.fn(), move: vi.fn(), end: vi.fn() });

describe('the native scrubber pan (9.19)', () => {
  it('starts on touch down with no minimum distance, on the JS thread, and reports y, the travel and the release', async () => {
    const { useGdScrubPan } = await import('./use-gd-scrub-pan.native');
    const h = handlers();
    useGdScrubPan(h, true);
    const c = mocks.config.value;
    if (c === null) throw new Error('Expected native pan handlers');
    expect([c.runOnJS, c.minDistance]).toEqual([true, 0]);
    c.onBegin({ y: 80 });
    c.onUpdate({ translationY: 12 });
    c.onFinalize();
    expect([h.begin, h.move, h.end].map((f) => f.mock.calls)).toEqual([[[80]], [[12]], [[]]]);
  });
  it('an invisible strip takes no touch: the pan is off until the strip shows', async () => {
    const { useGdScrubPan } = await import('./use-gd-scrub-pan.native');
    useGdScrubPan(handlers(), false);
    expect(mocks.config.value?.enabled).toBe(false);
    useGdScrubPan(handlers(), true);
    expect(mocks.config.value?.enabled).toBe(true);
  });
});
