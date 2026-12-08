import { describe, expect, it, vi } from 'vitest';

// The header is read as the element tree it returns; react-native and the text role are stood in for.
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('../../glass-deck/gd-text', () => ({
  gdText: (role: string, bp: string) => ({ role, bp }),
}));

type El = { type: unknown; props: Record<string, unknown> };

const render = async (bp: 'phone' | 'desktop', date: string): Promise<El> => {
  const { TodayHeader } = await import('./today-header');
  return TodayHeader({
    bp,
    c: { inkSky: 'sky' } as never,
    offline: false,
    date,
  });
};

// Every Text element under the header, at any depth (the title and date share a block).
const texts = (el: El): El[] => {
  const kids = ([] as unknown[])
    .concat(el.props.children)
    .filter((child): child is El => typeof child === 'object' && child !== null);
  return kids.flatMap((kid) => (kid.type === 'Text' ? [kid] : texts(kid)));
};

const dateText = (el: El, date: string) => texts(el).find((text) => text.props.children === date);

describe('TodayHeader date (O254)', () => {
  it('phone shows the date string it is given, in the 12/16 date role', async () => {
    const el = await render('phone', 'Monday 7 December');
    const date = dateText(el, 'Monday 7 December');
    expect(date).toBeDefined();
    expect(date?.props.style).toEqual([{ role: 'date', bp: 'phone' }, { color: 'sky' }]);
  });

  it('desktop still shows the date string, in the 14/20 date role', async () => {
    const el = await render('desktop', 'Monday 7 December');
    const date = dateText(el, 'Monday 7 December');
    expect(date).toBeDefined();
    expect(date?.props.style).toEqual([{ role: 'date', bp: 'desktop' }, { color: 'sky' }]);
  });
});
