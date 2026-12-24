import { describe, expect, it, vi } from 'vitest';
import { intakeWebCss } from './intake-web-css';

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

describe('the empty safety banner region (design 5.10, WCAG 4.1.3, ARIA22)', () => {
  it('stays exposed before its first banner, and out of the flow so it takes no room', () => {
    const rules = [...intakeWebCss().matchAll(/\.ban:empty\{([^}]*)\}/g)].map((m) => m[1]);
    expect(rules).toEqual(['position:absolute;']);
  });
});
