import { describe, expect, it } from 'vitest';
import {
  clientsCameBack,
  clientsCountsRead,
  clientsCountsWrite,
  clientsForget,
  clientsKeep,
  clientsKept,
  clientsNotePop,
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
  it('came back only when the last history step landed on the list after a client was opened', () => {
    clientsKeep({ top: 0, typed: '', cursor: null, openId: 'c1' });
    expect(clientsCameBack()).toBe(false);
    clientsNotePop('/clients/c1');
    expect(clientsCameBack()).toBe(false);
    clientsNotePop('/clients');
    expect(clientsCameBack()).toBe(true);
    clientsKeep({ top: 0, typed: '', cursor: null, openId: 'c2' });
    expect(clientsCameBack()).toBe(false);
    clientsForget();
  });
});
