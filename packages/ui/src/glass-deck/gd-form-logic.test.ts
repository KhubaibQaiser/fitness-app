import { describe, expect, it } from 'vitest';
import {
  GD_CHECK_D,
  GD_REVEAL_SHAPES,
  gdCodeCells,
  gdCodeDigits,
  gdDigitDelays,
  gdErrorEdge,
  gdExchangeMoves,
  gdFieldA11y,
  gdGoCanPress,
  gdGoState,
  gdGoWords,
  gdLine,
  gdPanelCarry,
  gdPanelResize,
  gdRevealState,
  gdShakeFrames,
} from './gd-form-logic';

describe('the code input rule (doc 9.13)', () => {
  it('keeps digits only and the first six: a pasted "12 34x56789" gives 123456', () => {
    expect(gdCodeDigits('12 34x56789')).toBe('123456');
  });
  it('a pasted "123 456" is not cut before the filter runs (no maxLength)', () => {
    expect(gdCodeDigits('123 456')).toBe('123456');
  });
  it('short and empty input pass through', () => {
    expect(gdCodeDigits('')).toBe('');
    expect(gdCodeDigits('a1b2')).toBe('12');
  });
});

describe('code cells', () => {
  it('draw one digit per cell; the active cell is the one after the last digit', () => {
    const cells = gdCodeCells('123');
    expect(cells.map((c) => c.digit)).toEqual(['1', '2', '3', '', '', '']);
    expect(cells.map((c) => c.active)).toEqual([false, false, false, true, false, false]);
  });
  it('the sixth is active once all are filled, and the first when empty', () => {
    expect(gdCodeCells('123456').findIndex((c) => c.active)).toBe(5);
    expect(gdCodeCells('').findIndex((c) => c.active)).toBe(0);
  });
  it('only an empty active cell shows the caret', () => {
    expect(gdCodeCells('12').filter((c) => c.caret).length).toBe(1);
    expect(gdCodeCells('123456').some((c) => c.caret)).toBe(false);
  });
  it('digits that land together arrive 28 ms apart, left to right; one digit has no delay', () => {
    expect(gdDigitDelays(0, 6)).toEqual([0, 28, 56, 84, 112, 140]);
    expect(gdDigitDelays(2, 3)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(gdDigitDelays(1, 4).slice(1, 4)).toEqual([28, 56, 84]);
  });
  it('clearing empties every cell and stamps no arrival', () => {
    expect(gdDigitDelays(4, 0)).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('field accessibility (doc 9.11)', () => {
  it('a required field is aria-required, an optional one carries nothing', () => {
    expect(gdFieldA11y({ required: true, invalid: false, describedBy: 'm' })).toEqual({
      'aria-required': true,
      'aria-invalid': false,
      'aria-describedby': 'm',
    });
    expect(gdFieldA11y({ required: false, invalid: false, describedBy: undefined })).toEqual({
      'aria-invalid': false,
    });
  });
  it('an error sets aria-invalid and keeps aria-describedby', () => {
    expect(gdFieldA11y({ required: true, invalid: true, describedBy: 'm' })).toMatchObject({
      'aria-invalid': true,
      'aria-describedby': 'm',
    });
  });
});

describe('error edge', () => {
  it('is flag at 62% of its alpha', () => {
    expect(gdErrorEdge('#a12f18')).toBe('rgba(161,47,24,0.62)');
    expect(gdErrorEdge('#ffc7ba')).toBe('rgba(255,199,186,0.62)');
  });
});

describe('password reveal (doc 9.12)', () => {
  it('hidden: slash drawn (offset 0), button not pressed, label "Show password"', () => {
    expect(gdRevealState(false)).toEqual({
      slashOffset: 0,
      pressed: false,
      label: 'Show password',
      secure: true,
    });
  });
  it('shown: slash drawn away (offset 22), pressed, label "Hide password"', () => {
    expect(gdRevealState(true)).toEqual({
      slashOffset: 22,
      pressed: true,
      label: 'Hide password',
      secure: false,
    });
  });
});

describe('panel resize (doc 9.10)', () => {
  const base = { h0: 200, t0: 100, h1: 260, t1: 70, ready: true, reduced: false };
  it('animates from the old box to the new one, the top edge travelling with it', () => {
    expect(gdPanelResize(base)).toEqual({
      from: { height: 200, translateY: 30 },
      to: { height: 260, translateY: 0 },
    });
  });
  it('does not run for a change under half a pixel: text would sit under a fractional transform for nothing', () => {
    expect(gdPanelResize({ ...base, h1: 200.3, t1: 100.018 })).toBeNull();
    expect(gdPanelResize({ ...base, h1: 200, t1: 99.5 })).not.toBeNull();
    expect(gdPanelResize({ ...base, h1: 200.5, t1: 100 })).not.toBeNull();
  });
  it('carries only what the layout does not move by itself, for a change of content and inside one alike', () => {
    // Desktop: the grid centres the panel, so at the old height it already stands at the old top. No carry:
    // the animated height alone moves both edges evenly from the middle (O253). 316 to 364 at 1440x1000.
    expect(gdPanelCarry({ t0: 342, topAtOldHeight: 342 })).toBe(0);
    expect(gdPanelCarry({ t0: 342, topAtOldHeight: 342 })).toBe(0);
    // Phone at 390x844: the top does not move at all.
    expect(gdPanelCarry({ t0: 194.2, topAtOldHeight: 194.2 })).toBe(0);
    // Phone at 390x664, sign-up arriving and fitted (O200): the top is anchored, so the fit's 33 px is carried.
    expect(gdPanelCarry({ t0: 169, topAtOldHeight: 136 })).toBe(33);
  });
  it('a centred panel growing from 316 to 364 moves both edges out together, from 342/658 to 318/682', () => {
    const carry = gdPanelCarry({ t0: 342, topAtOldHeight: 342 });
    const plan = gdPanelResize({ ...base, h0: 316, h1: 364, t0: 342, t1: 342 - carry });
    expect(plan?.from).toEqual({ height: 316, translateY: 0 });
  });
  it('runs when only the top moved', () => {
    expect(gdPanelResize({ ...base, h1: 200 })).not.toBeNull();
  });
  it('does not run if neither height nor top changed, before ready, or under reduced motion', () => {
    expect(gdPanelResize({ ...base, h1: 200, t1: 100 })).toBeNull();
    expect(gdPanelResize({ ...base, ready: false })).toBeNull();
    expect(gdPanelResize({ ...base, reduced: true })).toBeNull();
  });
});

describe('content exchange (doc 9.10)', () => {
  it('going forward the old slides left and the new comes from the right', () => {
    expect(gdExchangeMoves(1)).toEqual({ outTo: -16, inFrom: 16 });
  });
  it('going back is the reverse', () => {
    expect(gdExchangeMoves(-1)).toEqual({ outTo: 16, inFrom: -16 });
  });
});

describe('the primary while it waits and on success (doc 9.14)', () => {
  it('idle: arrow shown, label unshifted, no band, not busy', () => {
    expect(gdGoState('idle', false)).toEqual({
      busy: false,
      band: false,
      arrow: true,
      labelShift: 0,
      label: true,
      check: false,
      opacity: 1,
    });
  });
  it('waiting: aria-busy, band, no arrow, label 14 px to the middle, look not dimmed', () => {
    expect(gdGoState('waiting', false)).toEqual({
      busy: true,
      band: true,
      arrow: false,
      labelShift: 14,
      label: true,
      check: false,
      opacity: 1,
    });
  });
  it('success: band stopped, label gone, check drawn; not busy', () => {
    expect(gdGoState('success', false)).toMatchObject({
      busy: false,
      band: false,
      label: false,
      check: true,
    });
  });
  it('reduced motion: no band, the label at the middle at once, waiting at opacity .8', () => {
    expect(gdGoState('waiting', true)).toMatchObject({ band: false, labelShift: 14, opacity: 0.8 });
    expect(gdGoState('idle', true).opacity).toBe(1);
  });
});

describe('shake (doc 9.15)', () => {
  it('is six translateX steps; none under reduced motion', () => {
    expect(gdShakeFrames(false)).toEqual([0, -6, 5, -3, 2, 0].map((x) => ({ translateX: x })));
    expect(gdShakeFrames(true)).toBeNull();
  });
});

describe('reveal shapes', () => {
  it('are the eye, the pupil and the slash of doc 9.12', () => {
    const [eye, pupil] = GD_REVEAL_SHAPES.outline;
    expect(eye?.kind === 'path' && eye.d.startsWith('M2.500 12c2.200-4.200')).toBe(true);
    expect(pupil).toEqual({ kind: 'circle', cx: 12, cy: 12, r: 3 });
    expect(GD_REVEAL_SHAPES.slash).toBe('M4.500 4.500l15 15');
  });
});

describe('the success check', () => {
  it('is the doc check path', () => {
    expect(GD_CHECK_D).toBe('M5 12.500l4.500 4.500L19 7.500');
  });
});

describe('message lines (doc 9.11)', () => {
  it('an empty string is no line: it takes no space and describes nothing', () => {
    expect(gdLine('')).toBeUndefined();
    expect(gdLine(undefined)).toBeUndefined();
    expect(gdLine('Enter all 6 digits')).toBe('Enter all 6 digits');
  });
});

describe('the primary words and presses (doc 9.14)', () => {
  const form = (phase: 'idle' | 'waiting' | 'success') => ({ phase, waitingLabel: 'Signing in…' });
  it('is named by the words on show: its own while idle, the waiting words after', () => {
    expect(gdGoWords('Sign in', form('idle'))).toBe('Sign in');
    expect(gdGoWords('Sign in', form('waiting'))).toBe('Signing in…');
    expect(gdGoWords('Sign in', form('success'))).toBe('Signing in…');
  });
  it('a press does something only while idle', () => {
    expect(gdGoCanPress('idle')).toBe(true);
    expect(gdGoCanPress('waiting')).toBe(false);
    expect(gdGoCanPress('success')).toBe(false);
  });
});
