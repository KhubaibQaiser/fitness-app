import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { useDobBounds } from './use-dob-bounds';

// The static prerender refuses a clock read during render (ADR-0028 W4): the server render reads none.
vi.mock('@gymos/ui', () => ({
  todayCalendarDate: () => {
    throw new Error('the clock was read during a server render');
  },
  calendarDateYearsAgo: () => {
    throw new Error('the clock was read during a server render');
  },
}));

describe('useDobBounds', () => {
  it('is null in a server render and reads no clock there', () => {
    const seen: unknown[] = [];
    const Probe = () => {
      seen.push(useDobBounds());
      return null;
    };
    renderToString(<Probe />);
    expect(seen).toEqual([null]);
  });
});
