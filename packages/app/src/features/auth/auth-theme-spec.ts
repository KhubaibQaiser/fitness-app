import { cssBezier, GD_BEZIER, GD_MS, type GdIconName } from '@gymos/ui';

/** The icon the toggle shows for a theme, what pressing it says, and the theme it switches to. */
export const authThemeToggleState = (
  mode: 'light' | 'dark',
): { icon: Extract<GdIconName, 'sun' | 'moon'>; name: string; next: 'light' | 'dark' } =>
  mode === 'light'
    ? { icon: 'sun', name: 'Switch to dark theme', next: 'dark' }
    : { icon: 'moon', name: 'Switch to light theme', next: 'light' };

type Pose = { opacity: number; rotate: number; scale: number };
const REST: Pose = { opacity: 1, rotate: 0, scale: 1 };

/**
 * The two icons cross in place (PR A5): the leaving one turns 60 degrees further, shrinks to .6 and fades
 * out; the arriving one comes from minus 60 degrees and .6, so a turn the same way carries one into the other.
 */
export const AUTH_THEME_POSE = {
  leaving: { from: REST, to: { opacity: 0, rotate: 60, scale: 0.6 } },
  arriving: { from: { opacity: 0, rotate: -60, scale: 0.6 }, to: REST },
} as const satisfies Record<string, { from: Pose; to: Pose }>;

export type AuthThemeRole = keyof typeof AUTH_THEME_POSE;

/** Shared time and curve, none of its own: `t-move` on the CSS `out` (shared 10.2). */
export const AUTH_THEME_SWAP = { ms: GD_MS.move, ease: cssBezier(GD_BEZIER.out) } as const;

/** The pose pair as Web Animations keyframes (web only; native reads the numbers). */
export const authThemeSwapFrames = (role: AuthThemeRole) =>
  [AUTH_THEME_POSE[role].from, AUTH_THEME_POSE[role].to].map((p) => ({
    opacity: p.opacity,
    transform: `rotate(${p.rotate}deg) scale(${p.scale})`,
  }));
