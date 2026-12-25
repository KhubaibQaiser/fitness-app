import { GD_MS } from '@gymos/ui';
import { PALETTE_LOOK } from './palette-look';

export const PALETTE_STYLE_HREF = 'gd-palette';

export const paletteWebCss = (): string =>
  '.gd-palette-well{overflow:hidden auto;scrollbar-width:thin;scrollbar-color:var(--gd-rule) transparent}' +
  '@keyframes gd-palette-wait{from{opacity:0}}' +
  `.gd-palette-wait{animation:gd-palette-wait ${GD_MS.move}ms ease ${PALETTE_LOOK.waiting.afterMs}ms backwards}`;
