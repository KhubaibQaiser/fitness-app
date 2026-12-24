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

it('shows the line with the step under 1024, and the step control from 1024 (design 5.3)', () => {
  const [phone = '', desktop = ''] = intakeWebCss().split('@media (min-width:1024px){');
  expect(phone).toContain('.gd-intake .steps{display:none;}');
  expect(phone).not.toContain('.who .step-of');
  expect(desktop).toContain('.gd-intake .steps{display:inline-flex;');
  expect(desktop).toContain('.gd-intake .who .step-of{display:none;}');
});

it('outweighs the shared label rule, so "Sex" sits 14 under the name (design 5)', () => {
  expect(intakeWebCss()).toContain('.gd-intake .sub.sx{margin-top:6px;}');
});
