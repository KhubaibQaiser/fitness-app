import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  GD_SIDE_CLEAR: '0px',
  GD_SIDE_START: '0px',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSideMoveCss: () => '',
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { checkInWebCss } = await import('./check-in-web-css');

describe('the confirmation and the warning (5.6, 5.11.1)', () => {
  const css = checkInWebCss();

  it('draws the focus ring on a primary in the colour of its label', () => {
    expect(css).toContain(
      '.a-go [role=button]:focus-visible,.gd-checkin .row2.ask>:last-child [role=button]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}',
    );
  });

  it('puts the buttons on two rows when the label does not fit beside', () => {
    expect(css).toContain('.row2.ask{flex-wrap:wrap;}');
    expect(css).toMatch(/\.row2\.ask>:last-child\{[^}]*min-width:max-content;/);
  });

  it('gives the warning under the weight its own colour throughout', () => {
    expect(css).toContain('.hlp.c>*{color:inherit;}');
  });
});

describe('the check-in head on the phone (5.1, 5.2)', () => {
  const css = checkInWebCss();
  const at = css.indexOf('.hdr{display:grid');
  const query = css.slice(
    css.lastIndexOf('@media', at),
    css.indexOf('{', css.lastIndexOf('@media', at)),
  );

  it('lays the grid out on the phone only', () => {
    expect(at).toBeGreaterThan(-1);
    expect(query).toBe('@media (max-width:1023px)');
  });

  it('breaks a long unbroken name instead of running it under the buttons', () => {
    expect(css).toMatch(/\.who \.nm\{[^}]*min-width:0;overflow-wrap:anywhere;/);
  });

  it('puts the who line under the title, beside the back button', () => {
    expect(css).toContain('.hdr{display:grid;grid-template-columns:44px minmax(0,1fr);');
    expect(css).toMatch(/\.who\{grid-column:2;grid-row:2;/);
  });

  it('keeps the earlier and later buttons in a column of their own', () => {
    expect(css).toMatch(/\.pn\{grid-column:3;grid-row:1 \/ span 2;/);
  });
});

describe("the check-in's graph (shared 9.18)", () => {
  it('leaves room at the sides for a five-character axis label in the block that clips', () => {
    expect(checkInWebCss()).toMatch(
      /\.fold>\*\{min-height:0;margin-inline:-4px;padding-inline:4px;overflow:hidden;\}/,
    );
  });
});
