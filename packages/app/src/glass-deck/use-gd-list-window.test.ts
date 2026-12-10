import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, resetRuntime } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  gdRowHeight: () => 68,
  gdListWindow: (count: number, _layout: string, scroll: number, viewport: number) => ({
    start: Math.min(count, Math.max(0, Math.floor(scroll / 68) - 6)),
    end: Math.min(count, Math.ceil((scroll + viewport) / 68) + 6),
  }),
}));

beforeEach(resetRuntime);

describe('useGdListWindow', () => {
  it('moves the window with a jump at once, without waiting for the scroll event (a far scrubber jump)', async () => {
    const { useGdListWindow } = await import('./use-gd-list-window');
    const hook = () => useGdListWindow(300, 'phone', 832);
    expect(render(hook)).toMatchObject({ start: 0, end: 19 });
    render(hook).moveTo(9779);
    const after = render(hook);
    // Row 143 is at 9779: the window holds it before any scroll event has been heard.
    expect(after.start).toBeLessThanOrEqual(143);
    expect(after.end).toBeGreaterThan(143 + 12);
  });
});
