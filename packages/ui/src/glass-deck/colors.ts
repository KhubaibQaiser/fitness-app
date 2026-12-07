import type { PerMode } from './mode';

/**
 * Glass Deck ink, status, surfaces, edges and wells (shared design.md sections 2.1 and 2.2), light and
 * dark. The glass tints, `thumb`, `field`, `veil` and `bar` are the tuning set and live in `tuning.ts`.
 * Named as the doc names them, with `-` turned into camelCase. Added beside the Floodlight tokens
 * (ruling O210): nothing here is read by the Tamagui themes.
 */
export type GlassDeckColors = {
  /** Sky floor, page background. */
  base: string;
  /** Vignette at the top of the sky, the hero's veil. */
  vig: string;
  /** Primary text and lines. */
  ink: string;
  /** Secondary text, inactive labels, captions. */
  ink2: string;
  /** Field placeholder: ink-2 at 60%, fainter than the label (owner ruling). */
  placeholder: string;
  /** Text set straight on the sky. */
  inkSky: string;
  /** Red flag text, icon, chart end marker. */
  flag: string;
  /** Overdue text, icon, chart end marker. */
  over: string;
  /** Draft text, icon, chart end marker. */
  draft: string;
  /** Primary button, done token, badge, done stamp, ring arc. */
  lens: string;
  /** Text and icons on the lens. */
  onLens: string;
  /** Focus ring. */
  focus: string;
  /** 1 px rules, field edges, chart baseline. */
  rule: string;
  /** Week ring track. */
  arc: string;
  /** Hover fill of a desktop list row. */
  hover: string;
  /** Behind the sheet. */
  scrim: string;
  /** 1 px inner edge on every glass surface. */
  edge: string;
  /** Bright end of the light edge. */
  edgeHi: string;
  /** Faint end of the light edge; 1 px top highlight on thumbs. */
  edgeLo: string;
  /** Top sheen on glass. */
  sheen: string;
  /** Recessed well fill. */
  well: string;
  /** Shadow under a well's top lip; chip drop shadow. */
  wellSh: string;
  /** Light edge along a well's bottom, inside. */
  wellLo: string;
  /** Lip just below a well, outside. */
  wellLip: string;
  /** The larger shadow of a lifted (turning) card. */
  liftSh: string;
};

export const GLASS_DECK_COLORS: PerMode<GlassDeckColors> = {
  light: {
    base: '#e4eceb',
    vig: 'rgba(228,236,235,.5)',
    ink: '#0c1f23',
    ink2: '#34494c',
    placeholder: 'rgba(52,73,76,.6)',
    inkSky: '#0c1f23',
    flag: '#a12f18',
    over: '#774600',
    draft: '#0a5c55',
    lens: '#0c1f23',
    onLens: '#f2f7f6',
    focus: '#0c1f23',
    rule: 'rgba(12,31,35,.13)',
    arc: 'rgba(12,31,35,.18)',
    hover: 'rgba(255,255,255,.3)',
    scrim: 'rgba(20,44,50,.28)',
    edge: 'rgba(12,31,35,.07)',
    edgeHi: 'rgba(255,255,255,.98)',
    edgeLo: 'rgba(255,255,255,.5)',
    sheen: 'rgba(255,255,255,.4)',
    well: 'rgba(12,31,35,.05)',
    wellSh: 'rgba(16,48,56,.22)',
    wellLo: 'rgba(255,255,255,.85)',
    wellLip: 'rgba(255,255,255,.6)',
    liftSh: 'rgba(16,48,56,.34)',
  },
  dark: {
    base: '#0a2329',
    vig: 'rgba(10,35,41,.62)',
    ink: '#f4f8f7',
    ink2: '#cad8d7',
    placeholder: 'rgba(202,216,215,.6)',
    inkSky: '#ffffff',
    flag: '#ffc7ba',
    over: '#ffd99f',
    draft: '#a3ecdf',
    lens: '#f4f8f7',
    onLens: '#061417',
    focus: '#f4f8f7',
    rule: 'rgba(255,255,255,.16)',
    arc: 'rgba(255,255,255,.14)',
    hover: 'rgba(255,255,255,.05)',
    scrim: 'rgba(2,10,12,.5)',
    edge: 'rgba(255,255,255,.1)',
    edgeHi: 'rgba(255,255,255,.46)',
    edgeLo: 'rgba(255,255,255,.14)',
    sheen: 'rgba(255,255,255,.06)',
    well: 'rgba(0,0,0,.26)',
    wellSh: 'rgba(0,0,0,.55)',
    wellLo: 'rgba(255,255,255,.09)',
    wellLip: 'rgba(255,255,255,.06)',
    liftSh: 'rgba(0,0,0,.6)',
  },
};
