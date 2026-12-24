import { describe, expect, it } from 'vitest';
import { checkInAddressed } from './check-in-address';

describe('the check-in an address asks for', () => {
  it.each([
    ['/clients/c1/check-in', null],
    ['/clients/c1/check-ins/k1', 'k1'],
    ['/clients/c1', undefined],
    ['/clients/c2/check-in', undefined],
    ['/', undefined],
  ])('%s', (path, asked) => {
    expect(checkInAddressed(path, 'c1')).toBe(asked);
  });
});
