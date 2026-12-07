import { hexWithAlpha } from './color-mix';
import { GD_FORM, GD_REVEAL_EYE } from './gd-form-spec';
import { parseGdShapes } from './gd-icon-shape-parts';
import { GD_ICON_SHAPES } from './gd-icon-shapes';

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

export type GdBox = { height: number; translateY: number };

/**
 * The panel's resize (9.10): from the old height with the top edge carried (`t0 - t1`) to the new height.
 * Null when neither height nor top changed, before the screen is ready, or under reduced motion.
 */
export const gdPanelResize = ({
  h0,
  t0,
  h1,
  t1,
  ready,
  reduced,
}: {
  h0: number;
  t0: number;
  h1: number;
  t1: number;
  ready: boolean;
  reduced: boolean;
}): { from: GdBox; to: GdBox } | null =>
  // Under half a pixel nothing is seen to move, and an animation would only blur the text for its length.
  !ready || reduced || (Math.abs(h0 - h1) < 0.5 && Math.abs(t0 - t1) < 0.5)
    ? null
    : { from: { height: h0, translateY: t0 - t1 }, to: { height: h1, translateY: 0 } };

/**
 * How far the panel's top edge is carried at the start of a resize (9.10), so that neither edge ever jumps.
 * A change inside one content carries the whole move of the top (`t0 - t1`), as the prototype's reflow does.
 * A change of content carries only what the layout does not move by itself as the height animates: the old
 * top less where the new layout puts the top at the old height. Where the panel is centred (desktop) that is
 * nothing, and the animated height moves both edges evenly; where its top is anchored and the fit moved it
 * (a phone, auth 4, O200) it is the fit's move.
 */
export const gdPanelCarry = ({
  exchange,
  t0,
  t1,
  topAtOldHeight,
}: {
  /** The content itself changed (one form replacing another), not what one content shows. */
  exchange: boolean;
  t0: number;
  t1: number;
  /** Where the new layout puts the panel's top when the panel is given its old height. */
  topAtOldHeight: number;
}): number => (exchange ? t0 - topAtOldHeight : t0 - t1);

/** The content exchange's travel (9.10): forward (+1) the old leaves to the left and the new comes from the right. */
export const gdExchangeMoves = (direction: 1 | -1) => ({
  outTo: -GD_FORM.panel.exchange.slidePx * direction,
  inFrom: GD_FORM.panel.exchange.slidePx * direction,
});

export type GdGoPhase = 'idle' | 'waiting' | 'success';

/** What the primary draws in each phase (9.14); reduced motion drops the band and dims the waiting button to .8. */
export const gdGoState = (phase: GdGoPhase, reduced: boolean) => {
  const waiting = phase === 'waiting';
  return {
    busy: waiting,
    band: waiting && !reduced,
    arrow: phase === 'idle',
    labelShift: phase === 'idle' ? 0 : GD_FORM.go.labelShiftPx,
    label: phase !== 'success',
    check: phase === 'success',
    opacity: waiting && reduced ? GD_FORM.go.reducedOpacity : 1,
  };
};

/** The words the primary shows (and is named by): its own while idle, the waiting words after a submit and through success (9.14). */
export const gdGoWords = (
  label: string,
  form: { phase: GdGoPhase; waitingLabel: string },
): string => (form.phase === 'idle' ? label : form.waitingLabel);

/** A press does something only while the primary is idle: not while it waits, not once it has succeeded (9.14). */
export const gdGoCanPress = (phase: GdGoPhase): boolean => phase === 'idle';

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

const checkShape = parseGdShapes(GD_ICON_SHAPES.check)[0];
if (checkShape?.kind !== 'path') throw new Error('GD_ICON_SHAPES.check must be one path');

/** The check drawn in the primary on success (9.14): the doc's `check` path. */
export const GD_CHECK_D = checkShape.d;
