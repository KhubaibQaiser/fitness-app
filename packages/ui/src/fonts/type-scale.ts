/**
 * The role scale (tokens.md §10.3 plus the token set's bodyStrong, approved with the type sheet, O52), as
 * [font size, line height] per platform. Web below 744 px reads `phone`, from 744 px up (tablets too)
 * `desktop`. iOS sizes are the text styles at the default size; React Native scales them with Dynamic Type
 * (Android with the sp font scale). `type-scale.test.ts` checks every value against the token JSON.
 */

const typeRoles = [
  'displayHero',
  'displayTitle',
  'title',
  'headline',
  'body',
  'bodyStrong',
  'label',
  'chip',
  'caption',
  'input',
  'statLarge',
  'statMedium',
  'data',
] as const;

export type TypeRole = (typeof typeRoles)[number];

export type TypePlatform = 'desktop' | 'phone' | 'ios' | 'android';
type Metric = readonly [size: number, lineHeight: number];

export type RoleSpec = {
  /** `display` is Archivo at `width`; `ui` is Inter. */
  readonly face: 'display' | 'ui';
  readonly weight: '400' | '500' | '600' | '700';
  readonly width?: 112 | 125;
  /** Tabular figures (O52: the tabular roles and tables only). */
  readonly tabular?: true;
  /** Letter spacing in em. */
  readonly tracking?: number;
  /** React Native's maxFontSizeMultiplier: chips stop growing at 1.6× on iOS and Android. */
  readonly maxScale?: number;
} & Readonly<Record<TypePlatform, Metric>>;

export const TYPE_SCALE: Readonly<Record<TypeRole, RoleSpec>> = {
  displayHero: {
    face: 'display',
    weight: '700',
    width: 125,
    tabular: true,
    tracking: -0.01,
    desktop: [40, 44],
    phone: [34, 38],
    ios: [34, 41],
    android: [36, 44],
  },
  displayTitle: {
    face: 'display',
    weight: '700',
    width: 112,
    tracking: -0.005,
    desktop: [28, 32],
    phone: [24, 28],
    ios: [28, 34],
    android: [24, 32],
  },
  title: {
    face: 'ui',
    weight: '600',
    desktop: [20, 26],
    phone: [18, 24],
    ios: [20, 25],
    android: [22, 28],
  },
  headline: {
    face: 'ui',
    weight: '600',
    desktop: [16, 22],
    phone: [16, 22],
    ios: [17, 22],
    android: [16, 24],
  },
  body: {
    face: 'ui',
    weight: '400',
    desktop: [14, 20],
    phone: [15, 22],
    ios: [17, 22],
    android: [16, 24],
  },
  bodyStrong: {
    face: 'ui',
    weight: '500',
    desktop: [14, 20],
    phone: [15, 22],
    ios: [17, 22],
    android: [14, 20],
  },
  label: {
    face: 'ui',
    weight: '500',
    desktop: [13, 16],
    phone: [14, 18],
    ios: [15, 20],
    android: [14, 20],
  },
  chip: {
    face: 'ui',
    weight: '600',
    maxScale: 1.6,
    desktop: [12, 16],
    phone: [12, 16],
    ios: [12, 16],
    android: [12, 16],
  },
  caption: {
    face: 'ui',
    weight: '400',
    desktop: [12, 16],
    phone: [12, 16],
    ios: [13, 18],
    android: [12, 16],
  },
  input: {
    face: 'ui',
    weight: '400',
    desktop: [14, 20],
    phone: [16, 24],
    ios: [17, 22],
    android: [16, 24],
  },
  statLarge: {
    face: 'display',
    weight: '700',
    width: 112,
    tabular: true,
    desktop: [32, 36],
    phone: [28, 32],
    ios: [28, 34],
    android: [28, 36],
  },
  statMedium: {
    face: 'ui',
    weight: '600',
    tabular: true,
    desktop: [20, 24],
    phone: [20, 24],
    ios: [20, 25],
    android: [22, 28],
  },
  data: {
    face: 'ui',
    weight: '400',
    tabular: true,
    desktop: [14, 20],
    phone: [14, 20],
    ios: [15, 20],
    android: [14, 20],
  },
};

export const TYPE_ROLES: TypeRole[] = [...typeRoles];

/** Urdu's line-height styles (tokens.md §10.2): Nastaliq for headings and reading, Naskh for dense UI. */
type UrduStyle = { family: 'nastaliq' | 'naskh'; lineHeight: number };
const URDU_STYLE: Readonly<Record<TypeRole, UrduStyle>> = {
  displayHero: { family: 'nastaliq', lineHeight: 1.8 },
  displayTitle: { family: 'nastaliq', lineHeight: 1.8 },
  title: { family: 'nastaliq', lineHeight: 1.8 },
  headline: { family: 'nastaliq', lineHeight: 1.8 },
  body: { family: 'nastaliq', lineHeight: 2 },
  bodyStrong: { family: 'nastaliq', lineHeight: 2 },
  caption: { family: 'nastaliq', lineHeight: 2 },
  label: { family: 'naskh', lineHeight: 1.6 },
  input: { family: 'naskh', lineHeight: 1.6 },
  statLarge: { family: 'naskh', lineHeight: 1.6 },
  statMedium: { family: 'naskh', lineHeight: 1.6 },
  data: { family: 'naskh', lineHeight: 1.6 },
  chip: { family: 'naskh', lineHeight: 1.5 },
};

/**
 * A role in Urdu: Arabic-script letters look smaller at the same em, so sizes run 1 px larger on desktop
 * and 2 px larger elsewhere (native too, where Dynamic Type and sp scale the result), with the per-script
 * line height. Digits stay Western and set in Inter (T7).
 */
export const urduMetrics = (
  role: TypeRole,
  platform: TypePlatform,
): { family: 'nastaliq' | 'naskh'; fontSize: number; lineHeight: `${number}px` } => {
  const style = URDU_STYLE[role];
  const fontSize = TYPE_SCALE[role][platform][0] + (platform === 'desktop' ? 1 : 2);
  // px, as the roles pass it: Tamagui 3 on native reads a bare lineHeight as a multiple of the font size.
  const lineHeight = `${Math.round(fontSize * style.lineHeight)}px` as const;
  return { family: style.family, fontSize, lineHeight };
};
