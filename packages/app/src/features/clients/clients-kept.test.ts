import { describe, expect, it } from 'vitest';
import {
  clientsCountsRead,
  clientsCountsWrite,
  clientsForget,
  clientsKeep,
  clientsKept,
  clientsLanded,
  clientsMark,
  clientsMarked,
} from './clients-kept';

describe('the list as it was left for a client page (section 4)', () => {
  it('is there for the mount that comes back, every time it looks (Strict Mode looks twice), until that mount forgets it', () => {
    expect(clientsKept()).toBeNull();
    const left = { top: 4120, typed: 'am', cursor: 61, openId: 'c1' };
    clientsKeep(left);
    expect(clientsKept()).toEqual(left);
    expect(clientsKept()).toEqual(left);
    clientsForget();
    expect(clientsKept()).toBeNull();
  });
});

describe("the chips' last counts, so the hidden counts of a loading plate take their width (state 1)", () => {
  const counts = { all: 300, attention: 49, redFlag: 3, overdue: 9, new: 8, onTrack: 243 };
  it('round-trips the four chips', () => {
    expect(clientsCountsRead(clientsCountsWrite(counts))).toEqual({
      all: 300,
      attention: 49,
      new: 8,
      onTrack: 243,
    });
  });
  it('is null for nothing stored', () => {
    expect(clientsCountsRead(null)).toBeNull();
  });
  it.each([
    '',
    'x',
    '[]',
    '{"all":1}',
    '{"all":"3","attention":1,"new":1,"onTrack":1}',
    '{"all":-1,"attention":1,"new":1,"onTrack":1}',
  ])('throws on a stored value that is not four whole counts: %s', (raw) => {
    expect(() => clientsCountsRead(raw)).toThrow();
  });
});

describe("the browser's Back plays the back move; any other way to the list cuts (open point 17)", () => {
  it("marks the list's history entry with the opened client, keeping what the router stored there", () => {
    expect(clientsMark({ tree: 1 }, 'c1')).toEqual({ tree: 1, gymosOpenClient: 'c1' });
    expect(clientsMark(null, 'c1')).toEqual({ gymosOpenClient: 'c1' });
  });
  it('reads the mark back, and nothing from an entry without one', () => {
    expect(clientsMarked({ tree: 1, gymosOpenClient: 'c1' })).toBe('c1');
    expect(clientsMarked({ tree: 1 })).toBeNull();
    expect(clientsMarked(null)).toBeNull();
    expect(clientsMarked('text')).toBeNull();
  });
  it('takes the mark off again', () => {
    expect(clientsMark({ tree: 1, gymosOpenClient: 'c1' }, null)).toEqual({ tree: 1 });
  });
});

describe('whether a client page was opened from the list (its Back may use the history)', () => {
  it('is true once for the first landing after the list kept it, and stays true on the same entry', () => {
    clientsKeep({ top: 0, typed: '', cursor: null, openId: 'c1' });
    expect(clientsLanded('c1', {})).toBe(true);
    // The same entry, marked by that landing (Strict Mode runs the mount twice).
    expect(clientsLanded('c1', clientsMark({}, 'c1'))).toBe(true);
    clientsForget();
  });
  it('is false for a link back to the client after the page was left another way (stale kept list)', () => {
    clientsKeep({ top: 0, typed: '', cursor: null, openId: 'c1' });
    expect(clientsLanded('c1', {})).toBe(true);
    expect(clientsLanded('c1', {})).toBe(false);
    clientsForget();
  });
  it('is false for another client and with nothing kept', () => {
    expect(clientsLanded('c1', {})).toBe(false);
    clientsKeep({ top: 0, typed: '', cursor: null, openId: 'c1' });
    expect(clientsLanded('c2', {})).toBe(false);
    clientsForget();
  });
});
