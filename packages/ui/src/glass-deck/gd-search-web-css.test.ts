import { describe, expect, it } from 'vitest';
import { gdSearchWebCss } from './gd-search-web-css';

const css = gdSearchWebCss();

describe('search plate web transitions (9.17, 10.9)', () => {
  it('the clear button: opacity 240 ms on ease, scale 390 ms on the control spring', () => {
    expect(css).toMatch(
      /\.gd-search-clear\{transition:opacity 240ms cubic-bezier\(0\.25,0\.1,0\.25,1\),scale 390ms linear\(/,
    );
  });
  it('the key cap fades over 140 ms', () => {
    expect(css).toContain('.gd-search-key{transition:opacity 140ms cubic-bezier(0.25,0.1,0.25,1)}');
  });
  it('the well fill changes over 240 ms', () => {
    expect(css).toContain('.gd-search-well{transition:background-color 240ms');
  });
  it('reduced motion: opacity only, over 120 ms, no scale', () => {
    expect(css).toContain(
      '.gd-rm.gd-search-clear{transition:opacity 120ms linear;scale:1!important}',
    );
    expect(css).toContain('.gd-rm.gd-search-key{transition:opacity 120ms linear}');
  });
});
