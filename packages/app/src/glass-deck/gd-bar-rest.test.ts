import { describe, expect, it, vi } from 'vitest';
import { checkInWebCss } from '../features/check-in-deck/check-in-web-css';
import { intakeWebCss } from '../features/intake-deck/intake-web-css';
import { mealInstructionsWebCss } from '../features/meal-instructions-deck/meal-instructions-web-css';
import { taskFormWebCss } from '../features/task-form/task-form-web-css';
import { gdScreenScrollWebCss } from './gd-screen-scroll/gd-screen-scroll-web-css';

vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'ease',
  GD_BEZIER: {},
  GD_BUTTON: {},
  GD_MS: {},
  GD_SIDE_CLEAR: 0,
  GD_SIDE_START: 0,
  gdFontFace: () => '',
  gdSideMoveCss: () => '',
  gdSpringCurve: () => ({ points: [] }),
}));

const phoneOf = (css: string) => css.slice(0, css.indexOf('@media (min-width:1024px)'));
const endSpace = (foot: string) =>
  phoneOf(gdScreenScrollWebCss())
    .split(`[data-gd-scroll=${foot}]>*{padding-bottom:`)[1]
    ?.split(';')[0];
const barBottom = (css: string) =>
  phoneOf(css)
    .split(' .bar{position:sticky;bottom:')[1]
    ?.split(';')[0]
    ?.replace('var(--safe-b)', 'env(safe-area-inset-bottom,0px)');

describe('a pinned action bar on the phone (shared 9.44)', () => {
  it.each([
    ['New client', intakeWebCss(), 'bar', 24],
    ['Check-in', checkInWebCss(), 'bar', 24],
    ['Goal, Weigh-in and Dietary', taskFormWebCss(), 'bar', 24],
    ['Meal instructions', mealInstructionsWebCss(), 'dock-bar', 108],
  ])('%s: the bar pins where the page ends, so it keeps its 12 px gap', (_, css, foot, px) => {
    expect(barBottom(css)).toBe(`calc(env(safe-area-inset-bottom,0px) + ${px}px)`);
    expect(endSpace(foot)).toBe(barBottom(css));
  });
});
