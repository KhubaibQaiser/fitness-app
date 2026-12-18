import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leave } from './client-page-section-leave';

type Anim = { cancel: () => void; live: boolean };
const block = () => {
  const anims: Anim[] = [];
  return {
    animate: () => {
      const a: Anim = { live: true, cancel: () => void (a.live = false) };
      anims.push(a);
      return a;
    },
    getAnimations: () => anims.filter((a) => a.live),
  } as unknown as HTMLElement;
};

describe('the section change leave', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    const els = [block(), block()];
    const timer = { current: null as ReturnType<typeof setTimeout> | null };
    const place = vi.fn();
    const base = { timer, dir: 1, easing: 'linear', blocks: () => els, reduced: false, place };
    return { els, timer, place, base };
  };

  it('places a change to another section after the leave', () => {
    const { base, place } = setup();
    leave({ ...base, to: 'plan', shown: 'overview' });
    vi.advanceTimersByTime(89);
    expect(place).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(place).toHaveBeenCalledOnce();
  });

  it('A to B to A inside 90 ms leaves the blocks visible with no animation pending', () => {
    const { els, timer, base, place } = setup();
    leave({ ...base, to: 'plan', shown: 'overview' });
    vi.advanceTimersByTime(40);
    if (timer.current !== null) clearTimeout(timer.current); // go clears the pending change first
    leave({ ...base, dir: -1, to: 'overview', shown: 'overview' });
    vi.advanceTimersByTime(200);
    expect(place).not.toHaveBeenCalled();
    expect(els.flatMap((e) => e.getAnimations())).toHaveLength(0);
    expect(timer.current).toBeNull();
  });
});

describe('the three sections (design 5.3, O402)', () => {
  it('draws the steps and the figure on Overview alone', async () => {
    const { sectionRegions } = await import('./client-page-section');
    expect(sectionRegions('overview')).toEqual({ step: true, fig: true });
    expect(sectionRegions('progress')).toEqual({ step: false, fig: false });
    expect(sectionRegions('plan')).toEqual({ step: false, fig: false });
  });

  it('gives each section its address, with no journey or history', async () => {
    const { CLIENT_PAGE_SECTIONS, clientPageAddress, clientPageSectionPath } =
      await import('./client-page-section');
    expect(CLIENT_PAGE_SECTIONS.map((x) => x.label)).toEqual(['Overview', 'Progress', 'Plan']);
    expect(CLIENT_PAGE_SECTIONS.map((x) => clientPageSectionPath('c1', x.id))).toEqual([
      '/clients/c1',
      '/clients/c1/progress',
      '/clients/c1/meal-plan',
    ]);
    expect(clientPageAddress('/clients/c1/progress')).toEqual({ id: 'c1', section: 'progress' });
    expect(clientPageAddress('/clients/c1/journey')).toBeNull();
    expect(clientPageAddress('/clients/c1/history')).toBeNull();
    expect(clientPageAddress('/clients/new')).toBeNull();
  });
});
