/** Spacing (shared design.md section 6): the scale, the phone gutter, card padding and touch targets. */
export const GD_SPACE = { s4: 4, s8: 8, s12: 12, s16: 16, s24: 24, s32: 32 } as const;

/** A screen's content column sits 16 from each phone edge. */
export const GD_PHONE_GUTTER = GD_SPACE.s16;

/** Card padding: 24, 32 from 1280 up. */
export const GD_CARD_PADDING = { phone: 24, compact: 24, desktop: 32 } as const;

/** Touch targets are 44 or more. */
export const GD_TOUCH_TARGET = 44;
