import { afterEach, describe, expect, it, vi } from 'vitest';

/** `/dev/calendar` is a development stand-in: a production build answers 404 there (review N6). */

// The page alone: its fixture (the kit field) is covered by calendar-deck.test.tsx.
vi.mock('../app/dev/calendar/calendar-fixture', () => ({ CalendarFixture: () => null }));

const { default: Page } = await import('../app/dev/calendar/page');

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the /dev/calendar page', () => {
  it('calls notFound in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => Page({ searchParams: Promise.resolve({}) })).toThrow(
      /NEXT_HTTP_ERROR_FALLBACK;404/,
    );
  });

  it('renders the stand-in in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(Page({ searchParams: Promise.resolve({}) })).not.toBeNull();
  });
});
