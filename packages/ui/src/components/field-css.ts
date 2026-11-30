import { createContext } from 'react';
import { isWeb } from 'tamagui';
import { TABLET_RANGE_MIN_PX } from '../breakpoints';
import { TYPE_PLATFORM, TYPE_SCALE } from '../fonts';
import { elevation } from '../tokens/floodlight.generated';
import { TYPE_ROLE_STYLES } from './typography';

/** In a sheet, dialog or raised card a field draws `border.controlStrong` (kit sheet §2, F3 requirement 5). */
export const RaisedSurface = createContext(false);

export const FIELD_CLASS = 'gymos-fbox';
export const INPUT_CLASS = 'gymos-input';
export const MIRROR_CLASS = 'gymos-mirror';

/**
 * Web field rules. The box draws the one focus ring, so the input inside draws none. Inputs are 16 px on
 * phones and every touch screen, and 14 px only with a mouse from 744 px (F2, O66): a width alone can't tell.
 * `:root` and the element name outrank Tamagui's atomic classes and the app's global `*:focus-visible`.
 */
export const fieldWebCss =
  `:root .${FIELD_CLASS}:focus-within{outline:2px solid var(--focusRing);outline-offset:2px}` +
  `:root .${FIELD_CLASS} :is(input,textarea,select):focus-visible{outline:none}` +
  `:root :is(input,textarea,select,span).${INPUT_CLASS}{font-size:16px;line-height:24px}` +
  `[dir="rtl"] .${MIRROR_CLASS}{transform:scaleX(-1)}` +
  `@media (min-width:${TABLET_RANGE_MIN_PX}px) and (hover:hover) and (pointer:fine){:root :is(input,textarea,select,span).${INPUT_CLASS}{font-size:14px;line-height:20px}}`;

/**
 * Web: a real `<button>`, so Tab reaches it and Enter and Space press it (review B1); the browser's own
 * button look is cleared. Native keeps the element's accessibility role.
 */
export const pressable = isWeb
  ? ({ render: 'button', borderWidth: 0, backgroundColor: 'transparent', padding: 0 } as const)
  : ({} as const);

/** The overlay shadow per mode (F1 requirement 8): dark keeps its own, never the light one (review B9). */
export const overlayShadow = (mode: 'light' | 'dark'): string => elevation[mode].overlay;

const [nativeSize, nativeLeading] = TYPE_SCALE.input[TYPE_PLATFORM];

/** The input role. On web the size comes from `fieldWebCss` (touch or mouse), so none is set here. */
export const inputText = {
  fontFamily: TYPE_ROLE_STYLES.input.fontFamily,
  fontWeight: '400',
  color: '$fgPrimary',
  ...(isWeb
    ? { className: INPUT_CLASS }
    : { fontSize: nativeSize, lineHeight: `${nativeLeading}px` as const }),
} as const;

type DescriptionParts = { unit?: string | undefined; error: string | null; hint: string | null };

/** The ids a field's description reads, in order: the unit first, then the error or the helper (O66). */
export const describedByIds = (
  ids: { unit: string; error: string; hint: string },
  parts: DescriptionParts,
): string =>
  [parts.unit ? ids.unit : null, parts.error ? ids.error : parts.hint ? ids.hint : null]
    .filter((id): id is string => id !== null)
    .join(' ');

/** Native has no `aria-describedby`: the same description, unit first, as the accessibility hint. */
export const nativeHint = (parts: DescriptionParts): string | undefined => {
  const text = [parts.unit, parts.error ?? parts.hint].filter(Boolean).join('. ');
  return text === '' ? undefined : text;
};
