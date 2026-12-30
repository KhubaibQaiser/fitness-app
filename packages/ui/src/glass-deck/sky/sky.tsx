'use client';

import type { CSSProperties } from 'react';
import { GlassDeckVarsStyle } from '../glass-deck-recipe/glass-deck-vars-style';
import { poolColors, poolPlaces, SKY_OVERHANG_PX } from './sky-maths';
import { GD_SKY_CLASS, GD_SKY_STYLE_HREF, skyWebCss } from './sky-web-css';
import { useSkyHour } from './use-sky-hour';

/** Where a pool stands inside the box that overhangs the screen: `x + 48` of a box 96 px wider. */
const insideOverhang = (fraction: number) =>
  `calc(${fraction * 100}% + ${SKY_OVERHANG_PX - 2 * SKY_OVERHANG_PX * fraction}px)`;

type PoolStyle = CSSProperties & {
  '--gd-pool-x': string;
  '--gd-pool-y': string;
  '--gd-pool-c-light': string;
  '--gd-pool-c-dark': string;
};

/** Both modes' colours ride the pool; the stylesheet picks one by the `<html>` theme class (ADR-0028 W1a). */
const pool = (x: number, y: number, light: string, dark: string): PoolStyle => ({
  '--gd-pool-x': insideOverhang(x),
  '--gd-pool-y': insideOverhang(y),
  '--gd-pool-c-light': light,
  '--gd-pool-c-dark': dark,
});

/**
 * Web: the Glass Deck sky, behind everything, hidden from assistive technology. CSS only (shared
 * design.md section 3). `veil`: the Clients veil in place of the top vignette (clients design.md 3.6); `'inbox'`
 * carries it to the Inbox's wider column (inbox design.md 3.6). Native: `sky.native.tsx`. The stylesheet is hoisted once by React through `href`.
 */
export const GlassDeckSky = ({ veil = false }: { veil?: boolean | 'inbox' }) => {
  const hour = useSkyHour();
  // Fractions of the screen, so the CSS needs no pixel size and the server render matches.
  const { sun, cool } = poolPlaces(hour, 1, 1);
  const light = poolColors(hour, 'light');
  const dark = poolColors(hour, 'dark');
  return (
    <div className={GD_SKY_CLASS} aria-hidden="true">
      <GlassDeckVarsStyle />
      <style href={GD_SKY_STYLE_HREF} precedence="default">
        {skyWebCss()}
      </style>
      <div className="gd-sky-in">
        <div className="gd-pool" data-pool="sun" style={pool(sun.x, sun.y, light.sun, dark.sun)} />
        <div
          className="gd-pool"
          data-pool="cool"
          style={pool(cool.x, cool.y, light.cool, dark.cool)}
        />
      </div>
      <div className={veil === 'inbox' ? 'gd-veil gd-veil-inbox' : veil ? 'gd-veil' : 'gd-vig'} />
      <div className="gd-grain" />
    </div>
  );
};
