import type * as Tamagui from 'tamagui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TYPE_PLATFORM, TYPE_ROLES, TYPE_SCALE } from '../fonts';

/** The role styles as web (`isWeb` true) or native (false) builds them. */
const roleStyles = async (isWeb: boolean) => {
  vi.resetModules();
  vi.doMock('tamagui', async (importOriginal) => ({
    ...(await importOriginal<typeof Tamagui>()),
    isWeb,
  }));
  return (await import('./typography')).TYPE_ROLE_STYLES;
};

afterEach(() => {
  vi.doUnmock('tamagui');
});

describe('TYPE_ROLE_STYLES on web', () => {
  it('switches to the desktop sizes from 744 px, in pixels, through the tablet and desktop clauses', async () => {
    const styles = await roleStyles(true);
    expect(Object.keys(styles)).toEqual(TYPE_ROLES);
    for (const role of TYPE_ROLES) {
      const [size, leading] = TYPE_SCALE[role][TYPE_PLATFORM];
      const [desktopSize, desktopLeading] = TYPE_SCALE[role].desktop;
      expect(styles[role]).toMatchObject({
        fontSize: `${size}px tablet:${desktopSize}px desktop:${desktopSize}px`,
        // A bare number would be a multiple of the font size in CSS.
        lineHeight: `${leading}px tablet:${desktopLeading}px desktop:${desktopLeading}px`,
      });
      // Tamagui 3 dropped the $tablet and $desktop props: they reached the DOM as attributes.
      expect(Object.keys(styles[role]).some((key) => key.startsWith('$'))).toBe(false);
    }
    expect(styles.displayTitle.letterSpacing).toBe('-0.12px tablet:-0.14px desktop:-0.14px');
  });

  it('names the family itself, so a styled default draws Archivo', async () => {
    const styles = await roleStyles(true);
    expect(styles.displayTitle.fontFamily).toMatch(/^"Archivo SemiExpanded", /);
    expect(styles.displayHero.fontFamily).toMatch(/^"Archivo Expanded", /);
    expect(styles.body.fontFamily).toMatch(/Inter/);
  });
});

describe('TYPE_ROLE_STYLES on native', () => {
  it('keeps each line height in points and the font tokens', async () => {
    // Tamagui 3's native text metrics read a bare number as a multiple of the font size: the caption
    // role's 18 under a 13 pt label became a 234 pt line on the iOS login.
    const styles = await roleStyles(false);
    for (const role of TYPE_ROLES) {
      const [fontSize, lineHeight] = TYPE_SCALE[role][TYPE_PLATFORM];
      expect(styles[role]).toMatchObject({ fontSize, lineHeight: `${lineHeight}px` });
    }
    expect(styles.displayTitle.fontFamily).toBe('$display');
    expect(styles.displayHero.fontFamily).toBe('$displayWide');
    expect(styles.body.fontFamily).toBe('$body');
  });

  it('gives tabular figures to the tabular roles only', async () => {
    const styles = await roleStyles(false);
    for (const role of TYPE_ROLES) {
      if (TYPE_SCALE[role].tabular) expect(styles[role].fontVariant).toEqual(['tabular-nums']);
      else expect(styles[role]).not.toHaveProperty('fontVariant');
    }
  });
});
