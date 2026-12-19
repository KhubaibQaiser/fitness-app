import { GLASS_DECK_COLORS, type GlassDeckColors } from './colors';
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

const KEYS: readonly (keyof GdColors)[] = [
  ...(Object.keys(GLASS_DECK_COLORS.light) as (keyof GlassDeckColors)[]),
  'field',
  'g1',
  'g2f',
  'g3',
  'lensFill',
  'pcmClear',
  'ls',
  'ls0',
  'errorEdge',
  'shadow',
  'shadowNear',
];

/** Each colour as `var(--gd-…)`: one value for both themes, so what renders never depends on the mode in JS. */
const VARS = Object.fromEntries(KEYS.map((k) => [k, gdVar(k)])) as GdColors;

/** Web: the colours are CSS variables keyed on `html.t_dark` (`web-vars.ts`), so the HTML is the same in either theme. Native: `use-gd-colors.native.ts`. */
export const useGdColors = (): GdColors => VARS;
