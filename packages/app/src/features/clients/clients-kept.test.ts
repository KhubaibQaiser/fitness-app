import { describe, expect, it } from 'vitest';
import {
  clientsCountsRead,
  clientsCountsWrite,
  clientsForget,
  clientsKeep,
  clientsKept,
} from './clients-kept';

describe('the list as it was left for a client page (section 4)', () => {
  it('is there for the mount that comes back, every time it looks (Strict Mode looks twice), until that mount forgets it', () => {
    expect(clientsKept()).toBeNull();
    clientsKeep({ top: 4120, typed: 'am', cursor: 61 });
    expect(clientsKept()).toEqual({ top: 4120, typed: 'am', cursor: 61 });
    expect(clientsKept()).toEqual({ top: 4120, typed: 'am', cursor: 61 });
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
