import type { GlassDeckColors } from './colors';
import { gdVar } from './web-vars';

/** The colours a Glass Deck component paints with: the tokens plus the three tints and lights it also reads. */
export type GdColors = GlassDeckColors & {
  /** Inset field fill. */
  field: string;
  /** Far glass tint (the stack's current-client ring). */
  g1: string;
  /** A turning card's frozen glass (a ring round a chart mark, client page 5.8). */
  g2f: string;
  /** Near glass tint (the Skip stamp's fill). */
  g3: string;
  /** The focus lens's own fill. */
  lensFill: string;
  /** The week ring bloom's `clear` light. */
  pcmClear: string;
  /** The waiting primary's band of light: its middle and its transparent ends (9.14). */
  ls: string;
  ls0: string;
  /** The field's soft error edge: `flag` at 62% (9.11). */
  errorEdge: string;
  /** The far drop shadow (a pinned search plate's). */
  shadow: string;
  /** The near drop shadow (a card's). */
  shadowNear: string;
};

/** Each colour as `var(--gd-…)`, shared by both web themes. */
const VARS: GdColors = {
  base: gdVar('base'),
  vig: gdVar('vig'),
  ink: gdVar('ink'),
  ink2: gdVar('ink2'),
  placeholder: gdVar('placeholder'),
  inkSky: gdVar('inkSky'),
  flag: gdVar('flag'),
  over: gdVar('over'),
  draft: gdVar('draft'),
  lens: gdVar('lens'),
  onLens: gdVar('onLens'),
  focus: gdVar('focus'),
  rule: gdVar('rule'),
  arc: gdVar('arc'),
  hover: gdVar('hover'),
  scrim: gdVar('scrim'),
  edge: gdVar('edge'),
  edgeHi: gdVar('edgeHi'),
  edgeLo: gdVar('edgeLo'),
  sheen: gdVar('sheen'),
  well: gdVar('well'),
  wellSh: gdVar('wellSh'),
  wellLo: gdVar('wellLo'),
  wellLip: gdVar('wellLip'),
  liftSh: gdVar('liftSh'),
  field: gdVar('field'),
  g1: gdVar('g1'),
  g2f: gdVar('g2f'),
  g3: gdVar('g3'),
  lensFill: gdVar('lensFill'),
  pcmClear: gdVar('pcmClear'),
  ls: gdVar('ls'),
  ls0: gdVar('ls0'),
  errorEdge: gdVar('errorEdge'),
  shadow: gdVar('shadow'),
  shadowNear: gdVar('shadowNear'),
};

/** Web: the colours are CSS variables keyed on `html.t_dark` (`web-vars.ts`), so the HTML is the same in either theme. Native: `use-gd-colors.native.ts`. */
export const useGdColors = (): GdColors => VARS;
