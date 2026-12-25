import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const session = { isPresent: true };
vi.mock('./session-presence', () => ({ getSessionPresence: () => session.isPresent }));

const { clearKeptValues, createKeptValues } = await import('./kept-values');

type Goal = { target: string };
const goals = createKeptValues<Goal>();
const vitals = createKeptValues<{ weight: string }>();
const sara = { coachId: 'coach-1', place: '/clients/1/goal/new' };
const omar = { coachId: 'coach-1', place: '/clients/2/goal/new' };

beforeEach(() => {
  session.isPresent = true;
});
afterEach(clearKeptValues);

describe('typed values kept until they are saved', () => {
  it('gives back what was kept for this place, and nothing for another', () => {
    const typed = { target: '80' };
    goals.keep(sara, typed);
    expect(goals.read(sara)).toBe(typed);
    expect(goals.read(omar)).toBeUndefined();
    expect(vitals.read(sara)).toBeUndefined();
  });

  it('keeps the newest values only', () => {
    goals.keep(sara, { target: '80' });
    goals.keep(sara, { target: '78' });
    expect(goals.read(sara)).toEqual({ target: '78' });
  });

  it('forgets values once they are saved', () => {
    const typed = { target: '80' };
    goals.keep(sara, typed);
    goals.forget(sara, typed);
    expect(goals.read(sara)).toBeUndefined();
  });

  it('holds on to newer values when an older save works late', () => {
    const older = { target: '80' };
    const newer = { target: '78' };
    goals.keep(sara, older);
    goals.keep(sara, newer);
    goals.forget(sara, older);
    expect(goals.read(sara)).toBe(newer);
  });
});

describe('typed values and the session', () => {
  it('a second coach on the same browser never sees them', () => {
    goals.keep(sara, { target: '80' });
    expect(goals.read({ ...sara, coachId: 'coach-2' })).toBeUndefined();
  });

  it('the end of a session clears every form', () => {
    goals.keep(sara, { target: '80' });
    vitals.keep(sara, { weight: '90' });
    clearKeptValues();
    expect(goals.read(sara)).toBeUndefined();
    expect(vitals.read(sara)).toBeUndefined();
  });

  it('keeps nothing after the session ended, and gives nothing back', () => {
    goals.keep(sara, { target: '80' });
    session.isPresent = false;
    expect(goals.read(sara)).toBeUndefined();
    goals.keep(omar, { target: '70' });
    session.isPresent = true;
    expect(goals.read(omar)).toBeUndefined();
  });
});
