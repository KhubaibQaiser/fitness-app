// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leave } from './client-page-section-leave';
import { useClientPageSectionMotion } from './use-client-page-section-motion';

vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'linear',
  GD_BEZIER: { scriptIn: [0, 0, 1, 1] },
  gdSpringCurve: () => ({ durationMs: 420 }),
  gdSpringEasing: () => 'linear',
}));

type Anim = { cancel: () => void; live: boolean };
const block = () => {
  const anims: Anim[] = [];
  const element = document.createElement('section');
  element.className = 'r-main';
  const animate = vi.fn(() => {
    const a: Anim = { live: true, cancel: () => void (a.live = false) };
    anims.push(a);
    return a;
  });
  Object.defineProperties(element, {
    animate: { value: animate },
    getAnimations: { value: () => anims.filter((a) => a.live) },
  });
  return { element, animate };
};

describe('the section change leave', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    const els = [block().element, block().element];
    const timer: { current: ReturnType<typeof setTimeout> | null } = { current: null };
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

it('reads the current placement handler when the delayed section commits', () => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const element = document.createElement('section');
  const pg = document.createElement('section');
  pg.className = 'pg';
  const { element: main, animate } = block();
  element.append(pg);
  pg.append(main);
  const ref = { current: element };
  const root = createRoot(document.createElement('section'));
  const before = vi.fn();
  const after = vi.fn();
  let model: ReturnType<typeof useClientPageSectionMotion> | undefined;
  const Harness = ({ onPlaced }: { onPlaced: () => void }) => {
    model = useClientPageSectionMotion(ref, 'overview', false, onPlaced);
    return null;
  };
  const draw = (onPlaced: () => void) => {
    act(() => root.render(createElement(Harness, { onPlaced })));
  };
  try {
    draw(before);
    act(() => model?.go('overview', 'plan'));
    draw(after);
    act(() => {
      vi.advanceTimersByTime(89);
    });
    expect(model?.shown).toBe('overview');
    expect(before).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(model?.shown).toBe('plan');
    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledOnce();
    expect(animate).toHaveBeenCalledTimes(2);
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
