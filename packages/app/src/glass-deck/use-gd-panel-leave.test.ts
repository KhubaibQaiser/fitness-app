import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const rt = vi.hoisted(() => ({ run: (): unknown => undefined }));
vi.mock('react', () => ({
  useLayoutEffect: (run: () => unknown) => {
    rt.run = run;
  },
}));
class FakeHTMLElement {
  cloned = 0;
  cloneNode(deep: boolean) {
    this.cloned += deep ? 1 : 0;
    return { copyOf: this };
  }
}
vi.stubGlobal('HTMLElement', FakeHTMLElement);

describe('the leaving content (doc 9.10)', () => {
  it('hands over a deep copy of its DOM as it unmounts, not before', async () => {
    const { useGdPanelLeave } = await import('./use-gd-panel-leave');
    const el = new FakeHTMLElement();
    const onLeave = vi.fn();
    useGdPanelLeave({ current: el as never }, 'signin', onLeave);
    const cleanup = rt.run();
    expect(onLeave).not.toHaveBeenCalled();
    if (typeof cleanup !== 'function') throw new Error('the effect must return a cleanup');
    (cleanup as () => void)();
    const [key, copy] = onLeave.mock.calls[0] as [string, { copyOf: unknown }];
    expect(key).toBe('signin');
    expect(copy.copyOf).toBe(el);
    expect(el.cloned).toBe(1);
  });
});

describe('the panel (doc 9.10)', () => {
  it('has role group on the web so aria-labelledby is honoured', () => {
    const src = readFileSync(new URL('./gd-form-panel.tsx', import.meta.url), 'utf8');
    expect(src).toContain('role="group"');
    expect(src).toContain('aria-labelledby={labelledBy}');
  });
});
