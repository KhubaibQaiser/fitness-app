import { describe, expect, it } from 'vitest';
import { toolsPinned } from './tools-pin';

describe('the native results pane pin (shared 9.34)', () => {
  it('pins once the scroller passes the plate and the 12 px gap under it', () => {
    // The plate ends 120 down the content (head 66 + plate 54).
    expect(toolsPinned(0, 120)).toBe(false);
    expect(toolsPinned(132, 120)).toBe(false);
    expect(toolsPinned(133, 120)).toBe(true);
  });

  it('never pins without a plate (the error state)', () => {
    expect(toolsPinned(500, null)).toBe(false);
  });
});
