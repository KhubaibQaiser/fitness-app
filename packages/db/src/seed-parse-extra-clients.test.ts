import { describe, expect, it } from 'vitest';
import { parseExtraClients } from './seed';

describe('parseExtraClients', () => {
  it.each([
    [undefined, 0],
    ['0', 0],
    ['29', 29],
    ['5000', 5000],
  ])('reads %s as %s', (raw, expected) => {
    expect(parseExtraClients(raw)).toBe(expected);
  });

  it.each(['', '5001', '1e3', '0x10', '-1', ' 5'])('throws for %j and names it', (raw) => {
    expect(() => parseExtraClients(raw)).toThrow(JSON.stringify(raw));
  });
});
