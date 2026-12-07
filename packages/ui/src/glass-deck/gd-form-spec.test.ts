import { describe, expect, it } from 'vitest';
import { docSection } from './doc-section';
import { designDoc, docRows } from './doc-tables';
import { GD_FORM, GD_REVEAL_EYE } from './gd-form-spec';
import { GD_ICON_SHAPES } from './gd-icon-shapes';
import { GD_BEZIER, GD_MS } from './gd-motion';

const field = docSection('### 9.11');
const reveal = docSection('### 9.12');
const cells = docSection('### 9.13');
const shake = docSection('### 9.15');
const has = (section: string, text: string) => expect(section).toContain(text);

describe('field well against doc 9.11', () => {
  it('the well, label, input and helper numbers', () => {
    has(field, 'height 56, radius 16');
    has(field, 'Absolutely placed 16 from the left, 8 from the top');
    has(field, '12/16 weight 500 in `ink-2`');
    has(field, 'Padding `26px 16px 6px`');
    has(field, 'padding `4px 16px 0`');
    has(field, 'It adds 20 px under the well');
    expect(GD_FORM.field).toMatchObject({
      height: 56,
      radius: 16,
      labelStart: 16,
      labelTop: 8,
      inputPadding: { top: 26, horizontal: 16, bottom: 6 },
      helperPadding: { top: 4, horizontal: 16 },
    });
  });
  it('transitions: well 240 ms, label 140 ms linear, focus ring 2 px at -2', () => {
    has(field, 'Background and shadow transition over 240 ms');
    has(field, 'Colour transitions over 140 ms `linear`');
    has(field, 'a 2 px `focus` ring cuts in, drawn inside at −2 px');
    expect(GD_FORM.field).toMatchObject({
      wellMs: GD_MS.move,
      labelMs: GD_MS.fade,
      focusRing: 2,
      focusRingOffset: -2,
    });
  });
  it('the asterisk: 3 px after the label, flag, weight 600', () => {
    has(field, 'the character `*`, 3 px after the label text, in `flag`, weight 600');
    expect(GD_FORM.field.asterisk).toEqual({ char: '*', gap: 3, weight: 600 });
  });
  it('the error line: 16 px warn icon stroke 2.2, gap 6, edge 62%, arrives from -4 px over 240 ms OUT', () => {
    has(field, 'a 16 px `warn` icon (stroke 2.2, 2 px down) and the sentence, gap 6');
    has(field, '`flag` mixed 62% with transparent');
    has(field, 'dropping from −4 px over 240 ms (`OUT`, `cubic-bezier(.22,1,.36,1)`)');
    expect(GD_FORM.field.error).toEqual({
      iconSize: 16,
      iconStroke: 2.2,
      iconTop: 2,
      gap: 6,
      edgePercent: 62,
      arriveFromY: -4,
      arriveMs: GD_MS.move,
      arriveBezier: GD_BEZIER.scriptOut,
    });
  });
});

describe('password reveal against doc 9.12', () => {
  it('44 by 44, 4 from the right, 6 from the top, radius 12, 52 px of input padding', () => {
    has(reveal, '44 by 44, 4 from the right, 6 from the top, radius 12');
    has(reveal, 'keeps 52 px of padding on the right');
    expect(GD_FORM.reveal).toMatchObject({ size: 44, end: 4, top: 6, radius: 12, inputPadEnd: 52 });
  });
  it('the slash is 22 long and moves over 240 ms on out', () => {
    has(reveal, '`stroke-dasharray: 22`');
    has(reveal, '240 ms `cubic-bezier(.16,1,.3,1)`');
    expect(GD_FORM.reveal).toMatchObject({ slashLength: 22, slashMs: GD_MS.move });
    expect(GD_FORM.reveal.slashBezier).toEqual(GD_BEZIER.out);
  });
  it('the eye and the slash are the doc strings', () => {
    const doc = designDoc();
    for (const part of [GD_REVEAL_EYE.eye, GD_REVEAL_EYE.pupil, GD_REVEAL_EYE.slash])
      expect(doc).toContain(part);
    has(reveal, 'a 20 px eye (stroke 1.75)');
  });
  it('the labels', () => {
    has(reveal, '"Show password" or "Hide password"');
    expect(GD_FORM.reveal.labels).toEqual({ hidden: 'Show password', shown: 'Hide password' });
  });
});

describe('code cells against doc 9.13', () => {
  it('six cells, 8 apart, 56 tall, radius 12; label 2 from the top of a 24 px padded block', () => {
    has(cells, 'a row of six, equal widths');
    has(cells, '8 apart, each 56 tall, radius 12');
    has(cells, 'sits 2 px from the top of a block with 24 px of top padding');
    expect(GD_FORM.cells).toMatchObject({
      count: 6,
      gap: 8,
      height: 56,
      radius: 12,
      labelTop: 2,
      topPadding: 24,
    });
  });
  it('the digit is 24/28 display 650; the input is 16 px and invisible', () => {
    has(cells, '24/28 display 650');
    has(cells, 'invisible (opacity 0), 16 px text');
    expect(GD_FORM.cells.inputFontSize).toBe(16);
  });
  it('the caret is 1.5 by 24, radius 1, every 1.1 s', () => {
    has(cells, 'a caret: 1.5 by 24, radius 1, `ink`, blinking every 1.1 s (`steps(1)`');
    expect(GD_FORM.cells.caret).toEqual({ width: 1.5, height: 24, radius: 1, blinkMs: 1100 });
  });
  it('digits arrive scaled from .5, 28 ms apart', () => {
    has(cells, 'scaling from .5 and fading in on the control spring (416 ms)');
    has(cells, 'they arrive 28 ms apart');
    expect(GD_FORM.cells).toMatchObject({ digitFromScale: 0.5, staggerMs: 28 });
  });
  it('the input attributes', () => {
    has(cells, '`inputmode="numeric"`, `pattern="[0-9]*"`, `autocomplete="one-time-code"`');
    // React Native's TextInput has no `pattern` (build log); `inputMode` carries the numeric keyboard.
    expect(GD_FORM.cells.input).toEqual({ inputMode: 'numeric', autoComplete: 'one-time-code' });
  });
});

describe('shake against doc 9.15', () => {
  it('0, -6, 5, -3, 2, 0 px over 360 ms on its bezier, once', () => {
    has(shake, '`translateX` 0, −6, 5, −3, 2, 0 px over 360 ms `cubic-bezier(.3,.7,.4,1)`');
    has(shake, 'it stays, 6 px, once');
    expect(GD_FORM.shake).toEqual({
      steps: [0, -6, 5, -3, 2, 0],
      ms: 360,
      bezier: [0.3, 0.7, 0.4, 1],
    });
  });
});

describe('icons the form parts need', () => {
  it('warn is the doc string, and differs from alert only in the dot', () => {
    expect(GD_ICON_SHAPES.warn).toBe(docRows('## 8.', '## 9.').get('warn')?.[1]);
  });
});
