import { describe, expect, it } from 'vitest';
import { inboxStep } from './inbox-keys';

const none = { metaKey: false, ctrlKey: false, altKey: false };

describe('inboxStep (8.2)', () => {
  it('goes to the first row when none has focus, whichever arrow', () => {
    expect(inboxStep(['a', 'b'], null, 'ArrowDown', none)).toBe('a');
    expect(inboxStep(['a', 'b'], null, 'ArrowUp', none)).toBe('a');
  });
  it('moves one row and holds at the ends', () => {
    expect(inboxStep(['a', 'b', 'c'], 'b', 'ArrowDown', none)).toBe('c');
    expect(inboxStep(['a', 'b', 'c'], 'c', 'ArrowDown', none)).toBe('c');
    expect(inboxStep(['a', 'b', 'c'], 'a', 'ArrowUp', none)).toBe('a');
  });
  it('ignores other keys, modifiers and an empty list', () => {
    expect(inboxStep(['a'], null, 'Enter', none)).toBeNull();
    expect(inboxStep(['a'], null, 'ArrowDown', { ...none, metaKey: true })).toBeNull();
    expect(inboxStep([], null, 'ArrowDown', none)).toBeNull();
  });
});
