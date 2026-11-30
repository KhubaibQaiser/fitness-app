// The tenant brand at runtime (tokens.md §2.4, steps 1 to 8): one hex in, every action.* key and the focus
// ring out, in OKLCH at the tenant's hue. The colour math is the approved token sheet's
// (docs/revamp/mocks/F1/token-sheet.html): Oklab by Ottosson, colour-vision simulation by Machado 2009 at
// severity 1.0, gamut mapping by chroma at fixed L and H.
import { channels, contrast, luminance } from './contrast';
import { primitiveColors, themes } from './floodlight.generated';

type Mode = 'light' | 'dark';
type Vec = [number, number, number];

const MODES: Mode[] = ['light', 'dark'];
const STATUS_SOLID = {
  success: 'statusSuccessSolid',
  warning: 'statusWarningSolid',
  danger: 'statusDangerSolid',
  info: 'statusInfoSolid',
} as const;
const STATUSES = Object.keys(STATUS_SOLID) as (keyof typeof STATUS_SOLID)[];
const WHITE = primitiveColors.white;
const INK = themes.light.fgPrimary;
// Red-brand policy (T5): a brand this close to the danger fill would sit beside a red allergy warning.
const RED_BRAND_DELTA_E = 15;

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const toHex = (rgb: Vec) =>
  `#${rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase();
const lin = (hex: string) => channels(hex).map(toLin) as Vec;

const linToOklab = ([r, g, b]: Vec): Vec => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const oklabToLin = ([L, a, b]: Vec): Vec => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};
const toOklch = (hex: string) => {
  const [L, a, b] = linToOklab(lin(hex));
  return { L, C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180) / Math.PI };
};
const oklchLin = (L: number, C: number, H: number) =>
  oklabToLin([L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)]);
const inGamut = (rgb: Vec) => rgb.every((c) => c >= -1e-6 && c <= 1 + 1e-6);
// Out-of-gamut colours keep L and H and lose chroma until they fit sRGB (tokens.md §4.1).
const fromOklch = (L: number, C: number, H: number) => {
  if (!(L >= 0 && L <= 1)) throw new Error(`OKLCH lightness out of range: ${L}`);
  let rgb = oklchLin(L, C, H);
  if (!inGamut(rgb)) {
    let [lo, hi] = [0, C];
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchLin(L, mid, H))) lo = mid;
      else hi = mid;
    }
    rgb = oklchLin(L, lo, H);
  }
  return toHex(rgb.map(toGam) as Vec);
};
const shiftL = (hex: string, dL: number) => {
  const { L, C, H } = toOklch(hex);
  // Clamped, so a near-black or near-white colour stops at black or white instead of leaving the range.
  return fromOklch(Math.min(1, Math.max(0, L + dL)), C, H);
};

const CVD = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
} as const;
const labOf = (hex: string, sim?: keyof typeof CVD): Vec => {
  const c = lin(hex);
  if (!sim) return linToOklab(c);
  return linToOklab(
    CVD[sim].map(([r, g, b]) => Math.min(1, Math.max(0, r * c[0] + g * c[1] + b * c[2]))) as Vec,
  );
};
/** Oklab Delta E, scaled by 100. */
export const deltaE = (a: string, b: string, sim?: keyof typeof CVD) => {
  const [p, q] = [labOf(a, sim), labOf(b, sim)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100;
};

export type BrandModeTheme = {
  /** Filled actions: the fill, its label (white or ink), hover and pressed. */
  fill: string;
  on: string;
  hover: string;
  pressed: string;
  /** Links, selected labels and the focus ring: 4.5:1 or more on the surface and the canvas. */
  text: string;
  /** Selected rows and the selected tab pill, with their label at 4.5:1 or more. */
  wash: string;
  washText: string;
  /** The fill is under 3:1 on the surface, so buttons need a 1px border in `text` (WCAG 1.4.11). */
  border: boolean;
};

export type BrandTheme = {
  brand: string;
  /** `inverse-actions` is the red-brand policy (T5): actions use the inverse neutrals, not the brand. */
  policy: 'brand-actions' | 'inverse-actions';
  modes: Record<Mode, BrandModeTheme>;
  /** Oklab Delta E from each reserved status fill, under normal vision and protan and deutan simulation. */
  collisions: {
    status: keyof typeof STATUS_SOLID;
    normal: number;
    protan: number;
    deutan: number;
  }[];
  /** Adjustments made to the tenant's colour, for the caller to log. */
  log: string[];
};

/** Steps L by 0.005 at the brand's hue and chroma, from the brand itself, until `ok` holds. */
const stepUntil = (brand: string, dir: number, ok: (hex: string) => boolean) => {
  const { L, C, H } = toOklch(brand);
  for (let i = 0; i <= 200; i++) {
    const l = L + dir * 0.005 * i;
    if (l < 0 || l > 1) break;
    const hex = i ? fromOklch(l, C, H) : brand;
    if (ok(hex)) return hex;
  }
  throw new Error(`No tone of ${brand} reaches 4.5:1`);
};

/** CIELAB L*, 0 to 100. Unlike Oklab's L, it has a linear toe, so equal steps look equal near black too. */
export const lightnessLStar = (hex: string) => {
  const y = luminance(hex);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27;
};
// A state change is visible at 3 L* or more. Oklab Delta E 2 passed #000000 to #010101 (0.27 L*).
const VISIBLE_L_STAR = 3;

/** L moved by `dL`, or further in steps of 0.005 until it shows against `prev`; null if it never does. */
const visibleStep = (fill: string, prev: string, dL: number) => {
  const dir = Math.sign(dL);
  for (let d = dL; Math.abs(d) <= 1; d += dir * 0.005) {
    const hex = shiftL(fill, d);
    if (Math.abs(lightnessLStar(hex) - lightnessLStar(prev)) >= VISIBLE_L_STAR) return hex;
  }
  return null;
};

/**
 * Step 4, rulings O73: hover and pressed step darker by L 0.04 and 0.08, unless that drops the label under
 * 4.5:1 or can't move 3 L* from the step before (pure black, #050505, #111111); then both step lighter
 * together, so a press is visible on every brand.
 */
const actionSteps = (fill: string, on: string) => {
  for (const dir of [-1, 1]) {
    const hover = visibleStep(fill, fill, dir * 0.04);
    const pressed = hover && visibleStep(fill, hover, dir * 0.08);
    if (hover && pressed && contrast(on, hover) >= 4.5 && contrast(on, pressed) >= 4.5)
      return { hover, pressed };
  }
  throw new Error(`No hover and pressed step of ${fill} keeps its label at 4.5:1`);
};

const inverseActions = (mode: Mode): BrandModeTheme => {
  const t = themes[mode];
  return {
    fill: t.bgInverse,
    on: t.fgInverse,
    ...actionSteps(t.bgInverse, t.fgInverse),
    text: t.fgPrimary,
    wash: t.bgHover,
    washText: t.fgPrimary,
    border: contrast(t.bgInverse, t.bgSurface) < 3,
  };
};

/**
 * Derives the action states, text-safe tones, washes, border flag and collision report from a tenant's
 * one colour. Throws on anything but a #RRGGBB string, so a bad manifest fails at the boundary.
 */
export const deriveBrandTheme = (hex: unknown): BrandTheme => {
  // step 1
  if (typeof hex !== 'string' || !/^#[0-9A-F]{6}$/i.test(hex))
    throw new Error(`Invalid tenant brand colour ${JSON.stringify(hex)}: expected #RRGGBB`);
  const brand = hex.toUpperCase();
  const log: string[] = [];

  // step 2: keep the tenant's colour when white or ink on it reaches 4.5:1
  let fill = brand;
  let fillNote: string | null = null;
  if (Math.max(contrast(WHITE, brand), contrast(INK, brand)) < 4.5) {
    let i = 0;
    do {
      i += 1;
      fill = shiftL(brand, -0.005 * i);
    } while (contrast(WHITE, fill) < 4.5);
    fillNote = `Brand ${brand}: fill darkened by L ${(0.005 * i).toFixed(3)} to ${fill}.`;
  }
  // step 3
  const on = contrast(WHITE, fill) >= contrast(INK, fill) ? WHITE : INK;
  // step 4 (rulings O73)
  const { hover, pressed } = actionSteps(fill, on);

  // step 8, first: the policy decides what the per-mode keys are
  const collisions = STATUSES.map((status) => {
    const solid = themes.light[STATUS_SOLID[status]];
    return {
      status,
      normal: deltaE(brand, solid),
      protan: deltaE(brand, solid, 'protan'),
      deutan: deltaE(brand, solid, 'deutan'),
    };
  });
  const danger = collisions.find((c) => c.status === 'danger');
  if (!danger) throw new Error('No danger fill to check the brand against');
  const policy = danger.normal < RED_BRAND_DELTA_E ? 'inverse-actions' : 'brand-actions';
  // Inverse actions never use the fill, so its adjustment is not worth a start-up warning.
  if (fillNote !== null && policy === 'brand-actions') log.push(fillNote);

  const { C, H } = toOklch(brand);
  const modes = Object.fromEntries(
    MODES.map((mode): [Mode, BrandModeTheme] => {
      if (policy === 'inverse-actions') return [mode, inverseActions(mode)];
      const { bgSurface: surface, bgCanvas: canvas, bgHover: hoverGrey } = themes[mode];
      const dir = mode === 'light' ? -1 : 1;
      // step 6
      const wash = fromOklch(mode === 'light' ? 0.95 : 0.29, C / 3, H);
      return [
        mode,
        {
          fill,
          on,
          hover,
          pressed,
          // step 5
          text: stepUntil(
            brand,
            dir,
            (h) => contrast(h, surface) >= 4.5 && contrast(h, canvas) >= 4.5,
          ),
          wash,
          // Also on bg.hover, where brand text sits on the hover grey (rulings O96).
          washText: stepUntil(
            brand,
            dir,
            (h) => contrast(h, wash) >= 4.5 && contrast(h, hoverGrey) >= 4.5,
          ),
          // step 7
          border: contrast(fill, surface) < 3,
        },
      ];
    }),
  ) as Record<Mode, BrandModeTheme>;

  return { brand, policy, modes, collisions, log };
};

/**
 * The only theme keys a tenant's brand may set. `bg`, `fg`, `border`, `status`, `accent`, `viz`, `glass` and
 * `scrim` (and the chrome keys glass derives) always stay GymOS's (tokens.md §2.4 guardrails).
 */
export const BRAND_KEYS = [
  'actionBg',
  'actionBgHover',
  'actionBgPressed',
  'actionBorder',
  'actionFg',
  'actionText',
  'actionWash',
  'actionWashText',
  'focusRing',
] as const;
export type BrandKey = (typeof BRAND_KEYS)[number];

/**
 * One mode's brand keys. The focus ring is the text-safe tone (F3). The action border is that tone when the
 * border flag is set, otherwise the fill, so a component can always draw it.
 */
export const brandThemeKeys = (brand: BrandTheme, mode: Mode): Record<BrandKey, string> => {
  const m = brand.modes[mode];
  return {
    actionBg: m.fill,
    actionBgHover: m.hover,
    actionBgPressed: m.pressed,
    actionBorder: m.border ? m.text : m.fill,
    actionFg: m.on,
    actionText: m.text,
    actionWash: m.wash,
    actionWashText: m.washText,
    focusRing: m.text,
  };
};

/** Puts a tenant's keys on a theme. Throws on any key outside the brand slot. */
export const withTenantBrand = <T extends Record<string, string>, O extends Record<string, string>>(
  theme: T,
  overrides: O,
): T & O => {
  const allowed: readonly string[] = BRAND_KEYS;
  for (const key of Object.keys(overrides))
    if (!allowed.includes(key))
      throw new Error(
        `A tenant brand cannot set "${key}"; it may set only ${BRAND_KEYS.join(', ')}`,
      );
  return { ...theme, ...overrides };
};
