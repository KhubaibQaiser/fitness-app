import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  GD_DOCK_BADGE: { scaleFrom: 0.4, pop: { scale: 1.16, at: 0.35, ms: 420 } },
  GD_MS: { reduced: 120, move: 240, ui: 390 },
  gdDockBadgeRose: () => false,
  gdSpringEasing: () => 'linear',
  GLASS_DECK_COLORS: { light: {} },
  useGlassDeckMode: () => 'light',
  useReducedMotion: () => false,
}));

beforeEach(resetRuntime);

const at = async (badge: string | null) => {
  const { useGdDockBadge } = await import('./use-gd-dock-badge');
  const read = render(() => useGdDockBadge(badge));
  commit();
  return read;
};

describe('the Inbox count arriving (9.3, the approved drawing)', () => {
  it('holds no figure before the first count, so the first one is drawn still and does not roll in', async () => {
    expect((await at(null)).shown).toBeNull();
    await at('3');
    expect((await at('3')).shown).toBe('3');
  });

  it('keeps the last figure while the badge leaves', async () => {
    await at('3');
    await at(null);
    expect((await at(null)).shown).toBe('3');
  });
});
