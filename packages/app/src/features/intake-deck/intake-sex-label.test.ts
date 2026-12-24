import { expect, it, vi } from 'vitest';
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

it('outweighs the shared label rule, so "Sex" sits 14 under the name (design 5)', () => {
  expect(intakeWebCss()).toContain('.gd-intake .sub.sx{margin-top:6px;}');
});
