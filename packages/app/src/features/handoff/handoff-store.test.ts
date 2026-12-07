import { describe, expect, it } from 'vitest';
import { handoffTodayInert } from './handoff-spec';
import { createHandoffStore } from './handoff-store';

const TODAY = { slot: {}, stage: {}, state: 'card', face: null, line: null } as const;

const make = () => {
  let t = 1000;
  const store = createHandoffStore(() => t);
  const seen: string[] = [];
  store.subscribe(() => seen.push(store.get().phase));
  return { store, seen, tick: (ms: number) => (t += ms) };
};

describe('the hand-off store', () => {
  it('lets Today draw when the hold is over and its route is mounted, whichever is last; Today’s first word starts the clock', () => {
    const a = make();
    a.store.begin();
    a.store.setRoute(true);
    expect(a.store.get().phase).toBe('pending');
    a.tick(400);
    a.store.release();
    expect(a.store.get().phase).toBe('arriving');
    expect(a.store.under()).toBe(true);
    expect(a.store.elapsed()).toBe(0);
    a.tick(20);
    a.store.setToday(TODAY);
    expect(a.store.get()).toMatchObject({ phase: 'flying', startedAt: 1420 });

    const b = make();
    b.store.begin();
    b.store.release();
    expect(b.store.get().phase).toBe('pending');
    b.store.setRoute(true);
    expect(b.store.get().phase).toBe('arriving');
  });
  it('never plays twice: a second success, release or route does not restart it', () => {
    const { store, seen, tick } = make();
    store.setRoute(true);
    expect(store.begin()).toBe(true);
    store.release();
    store.setToday(TODAY);
    tick(100);
    expect(store.begin()).toBe(false);
    store.release();
    store.setRoute(true);
    store.setToday({ ...TODAY, state: 'waiting' });
    expect(store.get().startedAt).toBe(1000);
    // It entered `flying` once; Today's later words do not start it again.
    expect(seen.filter((p, i) => p === 'flying' && seen[i - 1] !== 'flying')).toHaveLength(1);
    tick(780);
    store.land();
    expect(store.get()).toMatchObject({ phase: 'idle', landedAt: 1880 });
    // Landed is over: nothing restarts it without a new success.
    store.release();
    store.setRoute(true);
    expect(store.get().phase).toBe('idle');
  });
  it('a hold from an earlier sign-in does not start the next one early', () => {
    const { store } = make();
    store.setRoute(true);
    store.begin();
    store.release();
    store.setToday(TODAY);
    store.land();
    store.begin();
    expect(store.get().phase).toBe('pending');
  });
  it('a resize or reduced motion lands it at once, from any time in the move', () => {
    const { store, tick } = make();
    store.setRoute(true);
    store.begin();
    store.release();
    store.setToday(TODAY);
    tick(37);
    expect(store.elapsed()).toBe(37);
    store.land();
    expect(store.get().phase).toBe('idle');
    expect(store.elapsed()).toBe(0);
  });
  it('landing does nothing unless flying, and Today’s report is dropped outside a hand-off', () => {
    const { store, seen } = make();
    store.land();
    store.setToday(TODAY);
    expect(seen).toEqual([]);
    store.begin();
    // Not while the check still draws: Today is not drawn then.
    store.setToday(TODAY);
    expect(store.get()).toMatchObject({ phase: 'pending', today: null });
    store.land();
    expect(store.get().phase).toBe('pending');
    store.cancel();
    expect(store.get()).toMatchObject({ phase: 'idle', today: null, landedAt: null });
  });
  it('Today is always released: every way out of arriving or flying ends idle (fix round 1, item 3)', () => {
    const start = (flying: boolean) => {
      const m = make();
      m.store.setRoute(true);
      m.store.begin();
      expect(handoffTodayInert(m.store.get().phase)).toBe(true);
      m.store.release();
      if (flying) m.store.setToday(TODAY);
      expect(handoffTodayInert(m.store.get().phase)).toBe(true);
      return m.store;
    };
    const landed = start(true);
    landed.land();
    expect(handoffTodayInert(landed.get().phase)).toBe(false);
    // Called off: a fault, the flow's time-out, the session lost, the auth screen unmounting.
    for (const flying of [true, false]) {
      const off = start(flying);
      off.cancel();
      expect(handoffTodayInert(off.get().phase)).toBe(false);
    }
    // Today's route going away (Back) does not leave a later Today inert: it is the phase that holds it.
    const back = start(true);
    back.setRoute(false);
    back.land();
    expect(handoffTodayInert(back.get().phase)).toBe(false);
  });
  it('late is set once, only while flying, and gone with the hand-off (fix round 2, H2)', () => {
    const { store, tick } = make();
    store.setLate();
    expect(store.get().late).toBe(false);
    store.setRoute(true);
    store.begin();
    store.release();
    store.setToday({ ...TODAY, state: 'waiting' });
    // The first frame after the lift gives the clock its zero.
    store.rezero(1012);
    expect(store.get().startedAt).toBe(1012);
    expect(store.elapsed()).toBe(-12);
    tick(600);
    store.setLate();
    expect(store.get().late).toBe(true);
    store.land();
    expect(store.get().late).toBe(false);
    store.rezero(5);
    expect(store.get().startedAt).toBeNull();
  });
});
