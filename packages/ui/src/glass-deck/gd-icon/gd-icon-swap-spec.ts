import { cssBezier, GD_BEZIER, GD_MS } from '../gd-motion';

type Pose = { opacity: number; rotate: number; scale: number };
const REST: Pose = { opacity: 1, rotate: 0, scale: 1 };

/**
 * One icon becoming another in place (the icon swap): the leaving icon turns 60 degrees further, shrinks to
 * .6 and fades out; the arriving one comes from minus 60 degrees and .6, so a turn the same way carries one
 * into the other. Not in the design doc: the owner asked for it on the auth theme toggle (2026-12-07).
 */
export const GD_ICON_SWAP_POSE = {
  leaving: { from: REST, to: { opacity: 0, rotate: 60, scale: 0.6 } },
  arriving: { from: { opacity: 0, rotate: -60, scale: 0.6 }, to: REST },
} as const satisfies Record<string, { from: Pose; to: Pose }>;

export type GdIconSwapRole = keyof typeof GD_ICON_SWAP_POSE;

/** Shared time and curve, none of its own: `t-move` on the CSS `out` (shared 10.2). */
export const GD_ICON_SWAP = { ms: GD_MS.move, ease: cssBezier(GD_BEZIER.out) } as const;

/** The pose pair as Web Animations keyframes (web only; native reads the numbers). */
export const gdIconSwapFrames = (role: GdIconSwapRole) =>
  [GD_ICON_SWAP_POSE[role].from, GD_ICON_SWAP_POSE[role].to].map((p) => ({
    opacity: p.opacity,
    transform: `rotate(${p.rotate}deg) scale(${p.scale})`,
  }));
