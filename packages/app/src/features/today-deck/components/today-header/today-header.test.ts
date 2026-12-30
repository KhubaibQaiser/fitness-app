import { describe, expect, it, vi } from 'vitest';
import { GLASS_DECK_COLORS } from '@gymos/ui/glass-deck-colors';

// The header is read as the element tree it returns; react-native and the text role are stood in for.
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('@gymos/ui', () => ({ GD_SHELL: { headerHeight: 76 } }));
vi.mock('../../../../glass-deck/gd-text', () => ({
  gdText: (role: string, bp: string) => ({ role, bp }),
}));

type El = { type: unknown; props: Record<string, unknown> };

const render = async (bp: 'phone' | 'desktop', date: string, offline = false): Promise<El> => {
  const { TodayHeader } = await import('./today-header');
  return TodayHeader({
    bp,
    c: { ...GLASS_DECK_COLORS.dark, inkSky: 'sky' },
    offline,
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

  it('desktop still shows the date string, in the date role (16/24 from 1024, shared 9.33)', async () => {
    const el = await render('desktop', 'Monday 7 December');
    const date = dateText(el, 'Monday 7 December');
    expect(date).toBeDefined();
    expect(date?.props.style).toEqual([{ role: 'date', bp: 'desktop' }, { color: 'sky' }]);
  });
});

describe('TodayHeader in the sidebar shell (shared 9.33, design.md 2.5)', () => {
  it('desktop: a 76 px block with the title at its top', async () => {
    const el = await render('desktop', 'Monday 7 December');
    expect(el.props.style).toMatchObject({
      minHeight: 76,
      paddingStart: 0,
      alignItems: 'flex-start',
      justifyContent: 'flex-start',
    });
  });
  it('phone: the 56 px row, unchanged', async () => {
    const el = await render('phone', 'Monday 7 December');
    expect(el.props.style).toMatchObject({ minHeight: 56, paddingStart: 16, alignItems: 'center' });
  });
  it('offline: the phone says so beside the title; desktop places its own line over the card', async () => {
    const said = async (bp: 'phone' | 'desktop') =>
      texts(await render(bp, 'Monday 7 December', true)).some((t) => t.props.role === 'status');
    expect(await said('phone')).toBe(true);
    expect(await said('desktop')).toBe(false);
  });
});
