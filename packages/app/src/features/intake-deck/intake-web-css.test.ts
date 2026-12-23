import { describe, expect, it, vi } from 'vitest';
import { intakeWebCss } from './intake-web-css';

// `@gymos/ui` pulls in React Native, which node cannot load; the rule under test reads none of it.
vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'ease',
  GD_BEZIER: {},
  GD_MS: {},
  GD_SIDE_CLEAR: 0,
  GD_SIDE_START: 0,
  gdFontFace: () => '',
  gdSideMoveCss: () => '',
  gdSpringCurve: () => ({ points: [] }),
}));

// No DOM here, so this reads the rule; the accessibility tree itself was checked in headless Chromium.
describe('the empty safety banner region (design 5.10, WCAG 4.1.3, ARIA22)', () => {
  it('stays exposed before its first banner, and out of the flow so it takes no room', () => {
    const rules = [...intakeWebCss().matchAll(/\.ban:empty\{([^}]*)\}/g)].map((m) => m[1]);
    expect(rules).toEqual(['position:absolute;']);
  });
});

describe('the close question while it fades out (design 5.18, shared 9.54)', () => {
  it('takes no press unless it is on', () => {
    const css = intakeWebCss();
    expect(/\.ask\{[^}]*pointer-events:none;/.test(css)).toBe(true);
    expect(/\.ask\.on\{[^}]*pointer-events:auto;/.test(css)).toBe(true);
  });
});
