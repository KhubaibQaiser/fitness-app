import { describe, expect, it } from 'vitest';
import { gdAccordionKey } from './gd-accordion-keys';

describe('the accordion keys (shared 9.40)', () => {
  it('moves between headers with Up, Down, Home and End, wrapping', () => {
    expect(gdAccordionKey('ArrowDown', 4, 5)).toBe(0);
    expect(gdAccordionKey('ArrowUp', 0, 5)).toBe(4);
    expect(gdAccordionKey('Home', 3, 5)).toBe(0);
    expect(gdAccordionKey('End', 1, 5)).toBe(4);
    expect(gdAccordionKey('Enter', 1, 5)).toBeNull();
  });
});
