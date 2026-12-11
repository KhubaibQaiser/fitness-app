import { describe, expect, it } from 'vitest';
import { toolsPaneStuck } from './tools-pane';

// A box whose top sits `top` px below the window's top, as getBoundingClientRect gives it.
const box = (top: number, height: number) => ({
  getBoundingClientRect: () => ({ top, bottom: top + height }),
});

describe('the Tools results pane is stuck past the plate and its 12 px gap (shared 9.34)', () => {
  // The phone at 390: scroller at y 12, the head 54 tall, the plate 52 tall, so the pane starts at 118.
  const at = (scrollTop: number) => {
    const plateTop = 12 + 54 - scrollTop;
    return toolsPaneStuck({ scrollTop, ...box(12, 832) }, box(plateTop, 52));
  };

  it('counts the plate from the scroller, not from its own parent: not stuck while the head is still above it', () => {
    expect(at(65)).toBe(false);
    expect(at(118)).toBe(false);
  });

  it('is stuck once the scroller passes the plate bottom plus 12', () => {
    expect(at(119)).toBe(true);
    expect(at(300)).toBe(true);
  });

  it('is never stuck without a plate (the error state)', () => {
    expect(toolsPaneStuck({ scrollTop: 400, ...box(12, 832) }, null)).toBe(false);
  });
});
