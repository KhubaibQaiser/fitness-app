import { describe, expect, it, vi } from 'vitest';

// The pill is read as the element tree it returns.
vi.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
vi.mock('@gymos/ui', () => ({
  GD_RADIUS: { notePill: 10 },
  GdIcon: 'Icon',
  GlassDeckRecipe: 'Recipe',
  useGdColors: () => ({ ink2: 'ink-2' }),
}));
vi.mock('./gd-text', () => ({ gdText: (role: string) => ({ role }) }));

type El = { type: unknown; props: Record<string, unknown> };

describe('the offline pill (shared 9.29; Today 2.5 on desktop)', () => {
  it('is a status: the `off` icon at 14 px and the words in 13/20 `ink-2`, on the field fill with the edge ring; long words wrap and the icon stays on the first row', async () => {
    const { GdOfflinePill } = await import('./gd-offline-pill');
    const pill = GdOfflinePill({
      words: 'Offline. Showing the last update.',
      style: { top: 24 },
    }) as El;
    expect(pill.props).toMatchObject({ role: 'status', style: { top: 24 } });
    const field = pill.props.children as El;
    expect(field.type).toBe('Recipe');
    expect(field.props).toMatchObject({
      recipe: 'field',
      fieldRing: 'edge',
      radius: 10,
      style: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
        paddingVertical: 2,
        paddingStart: 8,
        paddingEnd: 12,
      },
    });
    const [seat, words] = field.props.children as El[];
    expect(seat?.props.style).toEqual({ marginTop: 3 });
    const icon = seat?.props.children as El | undefined;
    expect(icon?.props).toMatchObject({ name: 'off', use: 'listStatus', color: 'ink-2' });
    expect(words?.props.style).toEqual([
      { role: 'chartNotePill' },
      { color: 'ink-2', flexShrink: 1 },
    ]);
    expect(words?.props.numberOfLines).toBeUndefined();
    expect(words?.props.children).toBe('Offline. Showing the last update.');
  });
});
