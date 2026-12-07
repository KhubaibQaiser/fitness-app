import { describe, expect, it } from 'vitest';
import { docSection, docTableRows } from './doc-section';
import { designDoc, docRows } from './doc-tables';
import { GD_FORM, GD_REVEAL_EYE } from './gd-form-spec';
import { GD_LIGHT_SWEEP } from './gd-form-tokens';
import { GD_ICON_SHAPES } from './gd-icon-shapes';
import { GD_BEZIER, GD_MS } from './gd-motion';

const panel = docSection('### 9.10');
const field = docSection('### 9.11');
const reveal = docSection('### 9.12');
const cells = docSection('### 9.13');
const wait = docSection('### 9.14');
const shake = docSection('### 9.15');
const has = (section: string, text: string) => expect(section).toContain(text);

describe('form panel against doc 9.10', () => {
  it('mid glass, radius 28, padding 12, gap 8', () => {
    has(panel, 'radius 28, padding 12');
    has(panel, 'a grid with an 8 px gap');
    expect(GD_FORM.panel).toMatchObject({ radius: 28, padding: 12, gap: 8 });
  });
  it('the content exchange: 100 ms out, 16 px slide, in from 100 ms', () => {
    has(panel, 'fades out over 100 ms `linear` while sliding 16 px away');
    has(panel, 'starting 100 ms in');
    expect(GD_FORM.panel.exchange).toEqual({ outMs: 100, slidePx: 16, inDelayMs: 100 });
    expect(GD_FORM.panel.reducedInMs).toBe(GD_MS.reduced);
    has(panel, 'the new content fades in over 120 ms');
  });
});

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

describe('primary while it waits, against doc 9.14', () => {
  it('4 px more above the button than the panel gap', () => {
    has(wait, "4 px more space above it than the panel's gap (so 12 from the block before)");
    expect(GD_FORM.go.extraTop + GD_FORM.panel.gap).toBe(12);
  });
  it('the band: 55% wide, 100deg, -110% to 290%, every 1100 ms on its bezier', () => {
    has(wait, '55% of the button wide');
    has(wait, 'linear-gradient(100deg, ls0, ls 48%, ls0)');
    has(
      wait,
      'from `translateX(-110%)` to `translateX(290%)`, every 1100 ms on `cubic-bezier(.4,0,.2,1)`',
    );
    expect(GD_FORM.go.band).toEqual({
      widthPercent: 55,
      angle: 100,
      midStopPercent: 48,
      fromPercent: -110,
      toPercent: 290,
      ms: 1100,
      bezier: [0.4, 0, 0.2, 1],
    });
  });
  it('the label slides 14 px over 390 ms; the arrow fades over 140 ms', () => {
    has(wait, 'the arrow fades out over 140 ms `linear`');
    has(wait, 'slides 14 px right, to the middle, over 390 ms');
    expect(GD_FORM.go).toMatchObject({
      labelShiftPx: 14,
      labelMs: GD_MS.ui,
      arrowFadeMs: GD_MS.fade,
    });
  });
  it('success: 24 px check, stroke 2.4, dash 30, 240 ms after 140 ms', () => {
    has(wait, 'a 24 px check (stroke 2.4, `on-lens`)');
    has(
      wait,
      '`stroke-dashoffset` 30 → 0 over 240 ms `cubic-bezier(.16,1,.3,1)`, starting 140 ms in',
    );
    expect(GD_FORM.go.check).toEqual({
      size: 24,
      stroke: 2.4,
      dash: 30,
      ms: GD_MS.move,
      delayMs: GD_MS.fade,
      bezier: GD_BEZIER.out,
    });
    expect(GD_FORM.go.labelOutMs).toBe(GD_MS.fade);
  });
  it('reduced motion: waiting button at .8, crossfade 120 ms', () => {
    has(wait, 'the waiting button sits at opacity .8');
    has(wait, 'crossfade over 120 ms');
    expect(GD_FORM.go.reducedOpacity).toBe(0.8);
  });
  it('the ls and ls0 tokens equal the doc table', () => {
    const rows = docTableRows(wait, '`ls');
    expect(rows.length).toBe(2);
    const cell = (name: string, i: number) =>
      rows.find((r) => r[0] === `\`${name}\``)?.[i]?.replace(/`/g, '');
    for (const mode of ['light', 'dark'] as const) {
      const i = mode === 'light' ? 1 : 2;
      expect(GD_LIGHT_SWEEP[mode].ls).toBe(cell('ls', i));
      expect(GD_LIGHT_SWEEP[mode].ls0).toBe(cell('ls0', i));
    }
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
