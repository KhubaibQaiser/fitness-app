import type { ComponentProps, ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type * as Kit from '@gymos/ui';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
// The barrel's date field ships TSX source a node test can't load.
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));

/**
 * F8 (docs/revamp/20-foundation.md, the approved mock docs/revamp/mocks/F8/illustration-slots.html): the
 * six empty-state slots and the auth hero keep these names and props, so L1 can swap the art without
 * touching a screen. All of them are decorative (rulings O52).
 */
const SLOTS = [
  'IllustrationError',
  'IllustrationInboxClear',
  'IllustrationNoClients',
  'IllustrationNoMatches',
  'IllustrationNoPlan',
  'IllustrationNotFound',
] as const;

type SlotProps = { size?: 'regular' | 'compact'; testID?: string };
expectTypeOf<ComponentProps<typeof Kit.IllustrationNoClients>>().toEqualTypeOf<SlotProps>();
expectTypeOf<ComponentProps<typeof Kit.IllustrationNoMatches>>().toEqualTypeOf<SlotProps>();
expectTypeOf<ComponentProps<typeof Kit.IllustrationNoPlan>>().toEqualTypeOf<SlotProps>();
expectTypeOf<ComponentProps<typeof Kit.IllustrationInboxClear>>().toEqualTypeOf<SlotProps>();
expectTypeOf<ComponentProps<typeof Kit.IllustrationNotFound>>().toEqualTypeOf<SlotProps>();
expectTypeOf<ComponentProps<typeof Kit.IllustrationError>>().toEqualTypeOf<SlotProps>();
expectTypeOf<ComponentProps<typeof Kit.AuthHero>>().toEqualTypeOf<{
  variant: 'column' | 'band';
  testID?: string;
}>();

const kit = () => import('@gymos/ui');

const render = async (node: (ui: typeof Kit) => ReactNode) => {
  const ui = await kit();
  return renderToString(
    <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
      {node(ui)}
    </ui.TamaguiProvider>,
  );
};

/** The opening tag of the element with this test id. */
const tagOf = (html: string, testID: string) => {
  const tag = new RegExp(`<[a-z]+[^>]*data-testid="${testID}"[^>]*>`).exec(html)?.[0];
  if (!tag) throw new Error(`No element with data-testid="${testID}"`);
  return tag;
};

/** Tamagui draws styles as atomic classes (`_w-<hash>`); this reads one class's rule from its CSS. */
const styleOf = async (tag: string, prefix: string) => {
  const cls = new RegExp(`\\b_${prefix}-\\d+\\b`).exec(tag)?.[0];
  if (!cls) throw new Error(`No _${prefix}- class on ${tag}`);
  const ui = await kit();
  return new RegExp(`\\.${cls}\\{([^}]*)\\}`).exec(ui.tamaguiConfig.getCSS())?.[1];
};

describe('F8 illustration slots on web', () => {
  it('exports exactly the six slots and the auth hero', async () => {
    const ui = await kit();
    const names = Object.keys(ui).filter((name) => /^(Illustration|AuthHero)/.test(name));
    expect(names.sort()).toEqual(['AuthHero', ...SLOTS]);
    // The first test loads and transforms the whole `@gymos/ui` barrel, which takes over 5 s on CI runners.
  }, 30_000);

  it.each(SLOTS)(
    '%s is decorative and sized 96 with a 40 px glyph, or 64 with 27 compact',
    async (name) => {
      const html = await render((ui) => {
        const Slot = ui[name];
        return (
          <>
            <Slot testID="regular" />
            <Slot size="compact" testID="compact" />
          </>
        );
      });
      for (const [testID, disc, glyph] of [
        ['regular', 96, 40],
        ['compact', 64, 27],
      ] as const) {
        const tag = tagOf(html, testID);
        expect(tag).toContain('aria-hidden="true"');
        expect(await styleOf(tag, 'w')).toBe(`width:${disc}px`);
        expect(await styleOf(tag, 'h')).toBe(`height:${disc}px`);
        const after = html.slice(html.indexOf(tag));
        expect(after).toMatch(new RegExp(`<svg[^>]*width="${glyph}"`));
      }
      expect(html).not.toMatch(/aria-label=|<img/);
    },
  );
});

describe('F8 auth hero on web', () => {
  it.each(['column', 'band'] as const)(
    'serves the %s as AVIF and WebP at 648 and 864 px, with an empty alt',
    async (variant) => {
      const html = await render((ui) => <ui.AuthHero variant={variant} testID="hero" />);
      expect(tagOf(html, 'hero')).toMatch(/^<picture/);
      expect(html).toContain(
        'type="image/avif" srcSet="/auth/hero-648.avif 648w, /auth/hero-864.avif 864w"',
      );
      expect(html).toMatch(
        /<img[^>]*src="\/auth\/hero-864\.webp"[^>]*srcSet="\/auth\/hero-648\.webp 648w, \/auth\/hero-864\.webp 864w"/,
      );
      expect(html).toMatch(/<img[^>]*alt=""/);
      expect(html).not.toContain('432');
      expect(html).not.toContain('hero.jpg');
    },
  );

  it('sizes the column by the approved formula and the band by the window width', async () => {
    const column = await render((ui) => <ui.AuthHero variant="column" />);
    const band = await render((ui) => <ui.AuthHero variant="band" />);
    const sizes = (html: string) => [...html.matchAll(/sizes="([^"]*)"/g)].map((m) => m[1]);
    expect(sizes(column)).toEqual([
      'max(50vw, calc(100vw - 560px), 75vh)',
      'max(50vw, calc(100vw - 560px), 75vh)',
    ]);
    expect(sizes(band)).toEqual(['100vw', '100vw']);
  });
});
