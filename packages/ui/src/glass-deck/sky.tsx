'use client';

import type { CSSProperties } from 'react';
import { poolColors, poolPlaces, SKY_OVERHANG_PX } from './sky-maths';
import { GD_SKY_CLASS, GD_SKY_STYLE_HREF, skyWebCss } from './sky-web-css';
import { useGlassDeckMode } from './use-glass-deck-mode';
import { useSkyHour } from './use-sky-hour';

/** Where a pool stands inside the box that overhangs the screen: `x + 48` of a box 96 px wider. */
const insideOverhang = (fraction: number) =>
  `calc(${fraction * 100}% + ${SKY_OVERHANG_PX - 2 * SKY_OVERHANG_PX * fraction}px)`;

const pool = (x: number, y: number, color: string) =>
  ({
    '--gd-pool-x': insideOverhang(x),
    '--gd-pool-y': insideOverhang(y),
    '--gd-pool-c': color,
  }) as CSSProperties;

/**
 * Web: the Glass Deck sky, behind everything, hidden from assistive technology. CSS only (shared
 * design.md section 3). `veil`: the Clients veil in place of the top vignette (clients design.md 3.6); `'inbox'`
 * carries it to the Inbox's wider column (inbox design.md 3.6). Native: `sky.native.tsx`. The stylesheet is hoisted once by React through `href`.
 */
export const GlassDeckSky = ({ veil = false }: { veil?: boolean | 'inbox' }) => {
  const mode = useGlassDeckMode();
  const hour = useSkyHour();
  // Fractions of the screen, so the CSS needs no pixel size and the server render matches.
  const { sun, cool } = poolPlaces(hour, 1, 1);
  const colors = poolColors(hour, mode);
  return (
    <div className={GD_SKY_CLASS} data-gd-mode={mode} aria-hidden="true">
      <style href={GD_SKY_STYLE_HREF} precedence="default">
        {skyWebCss()}
      </style>
      <div className="gd-sky-in">
        <div className="gd-pool" data-pool="sun" style={pool(sun.x, sun.y, colors.sun)} />
        <div className="gd-pool" data-pool="cool" style={pool(cool.x, cool.y, colors.cool)} />
      </div>
      <div className={veil === 'inbox' ? 'gd-veil gd-veil-inbox' : veil ? 'gd-veil' : 'gd-vig'} />
      <div className="gd-grain" />
    </div>
  );
};
