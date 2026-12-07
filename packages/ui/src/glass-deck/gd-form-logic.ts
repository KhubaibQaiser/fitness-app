import { hexWithAlpha } from './color-mix';
import { GD_FORM, GD_REVEAL_EYE } from './gd-form-spec';
import { parseGdShapes } from './gd-icon-shape-parts';

/** Section 9.13 input rule: every change keeps digits only and the first six. No `maxLength`: it would cut "123 456" before this ran. */
export const gdCodeDigits = (raw: string): string =>
  raw.replace(/\D/g, '').slice(0, GD_FORM.cells.count);

export type GdCodeCell = { digit: string; active: boolean; caret: boolean };

/** The six cells for a value: the active one is after the last digit (the sixth once full); an empty active cell has the caret. */
export const gdCodeCells = (value: string): GdCodeCell[] => {
  const active = Math.min(value.length, GD_FORM.cells.count - 1);
  return Array.from({ length: GD_FORM.cells.count }, (_, i) => {
    const digit = value[i] ?? '';
    return { digit, active: i === active, caret: i === active && digit === '' };
  });
};

/** The arrival delay of each cell's digit: 28 ms apart left to right when more than one digit lands at once (a paste), else none. */
export const gdDigitDelays = (previousLength: number, nextLength: number): number[] => {
  const many = nextLength - previousLength > 1;
  return Array.from({ length: GD_FORM.cells.count }, (_, i) =>
    many ? i * GD_FORM.cells.staggerMs : 0,
  );
};

/** A helper or error sentence, or undefined when there is none: an empty string takes no space and describes nothing (9.11). */
export const gdLine = (text: string | undefined): string | undefined =>
  text === undefined || text === '' ? undefined : text;

/** The accessibility attributes of an input (9.11): required says so, an error is invalid, both point at the message line. */
export const gdFieldA11y = ({
  required,
  invalid,
  describedBy,
}: {
  required: boolean;
  invalid: boolean;
  describedBy: string | undefined;
}) => ({
  ...(required ? { 'aria-required': true as const } : {}),
  'aria-invalid': invalid,
  ...(describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
});

/** `color-mix(in srgb, flag 62%, transparent)` for a `#rrggbb` token: the same colour at 62% of its alpha. */
export const gdErrorEdge = (flag: string): string =>
  hexWithAlpha(flag, GD_FORM.field.error.edgePercent / 100);

/** The reveal's state (9.12): the slash is drawn while hidden and drawn away while shown. */
export const gdRevealState = (shown: boolean) => ({
  slashOffset: shown ? GD_FORM.reveal.slashLength : 0,
  pressed: shown,
  label: shown ? GD_FORM.reveal.labels.shown : GD_FORM.reveal.labels.hidden,
  secure: !shown,
});

/** The shake's steps (9.15); none under reduced motion: the edge and the sentence carry the meaning. */
export const gdShakeFrames = (reduced: boolean): { translateX: number }[] | null =>
  reduced ? null : GD_FORM.shake.steps.map((translateX) => ({ translateX }));

const slashShape = parseGdShapes(GD_REVEAL_EYE.slash)[0];
if (slashShape?.kind !== 'path') throw new Error('GD_REVEAL_EYE.slash must be one path');

/** The reveal icon as drawable shapes (9.12): the eye and pupil, and the slash's path apart, since it alone is animated. */
export const GD_REVEAL_SHAPES = {
  outline: parseGdShapes(GD_REVEAL_EYE.eye + GD_REVEAL_EYE.pupil),
  slash: slashShape.d,
} as const;
