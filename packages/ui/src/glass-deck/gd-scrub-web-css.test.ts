import { describe, expect, it } from 'vitest';
import { gdScrubWebCss } from './gd-scrub-web-css';

const css = gdScrubWebCss();
const ease = 'cubic-bezier(0.25,0.1,0.25,1)';

describe('scrubber web transitions (9.19)', () => {
  it('the strip fades over 240 ms', () => {
    expect(css).toContain(`.gd-scrub{transition:opacity 240ms ${ease}}`);
  });
  it('the thumb changes width, opacity and colour over 140 ms', () => {
    expect(css).toContain(
      `.gd-scrub-thumb{transition:width 140ms ${ease},opacity 140ms ${ease},background-color 140ms ${ease}}`,
    );
  });
  it('the bubble: opacity 140 ms, scale 390 ms on the control spring', () => {
    expect(css).toMatch(
      new RegExp(
        `\\.gd-scrub-bubble\\{transition:opacity 140ms ${ease.replace(/[()]/g, '\\$&')},scale 390ms linear\\(`,
      ),
    );
  });
  it('reduced motion: size and scale cut, opacity and colour fade over 120 ms', () => {
    expect(css).toContain(
      '.gd-rm.gd-scrub-thumb{transition:opacity 120ms linear,background-color 120ms linear}',
    );
    expect(css).toContain('.gd-rm.gd-scrub-bubble{transition:opacity 120ms linear}');
    expect(css).toContain('.gd-rm.gd-scrub{transition:opacity 120ms linear}');
  });
});
