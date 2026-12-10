import { describe, expect, it, vi } from 'vitest';

// The back is read as the element tree it returns.
vi.mock('react', () => ({ memo: (fn: unknown) => fn }));
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('../../glass-deck/gd-text', () => ({ gdText: () => ({}) }));
vi.mock('./today-wells', () => ({ TodayWells: 'Wells' }));

type El = { type: unknown; props: { style?: Record<string, unknown>; children: El[] } };

describe("the card's back (Today 3.7; both drawings' `.side.b`: a column, gap 8)", () => {
  it('keeps 8 px between the 36 px strip and the wells, so the first well starts 44 under the card top', async () => {
    const { TodayCardBack } = await import('./today-card-back');
    const back = (TodayCardBack as unknown as (p: object) => El)({
      client: { name: 'Demo client 1' },
      c: { ink: 'ink' },
      short: {},
    });
    const [strip, wells] = back.props.children;
    expect(strip?.props.style).toMatchObject({ height: 36, marginBottom: 8 });
    expect(wells?.type).toBe('Wells');
  });
});
