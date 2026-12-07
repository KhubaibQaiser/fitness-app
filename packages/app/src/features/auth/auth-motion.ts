import { cssBezier, GD_BEZIER, GD_MS, gdAnimate, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { AUTH, authRideEasing } from './auth-spec';
import { AUTH_THEME_SWAP, authThemeSwapFrames, type AuthThemeRole } from './auth-theme-spec';

/**
 * Web: auth's own motion (auth design.md 7.1, 5.1, 5.4, open point 16), on Web Animations through the shared
 * `gdAnimate`, which applies the reduced-motion rule (opacity only, 120 ms). The form parts' motion is the
 * shared parts'. Native: `.native.ts`.
 */
const el = (node: unknown): HTMLElement | null => (node instanceof HTMLElement ? node : null);
const spring = (name: 'layout' | 'control') => ({
  dur: gdSpringCurve(name).durationMs,
  ease: gdSpringEasing(name),
});
const rise = [
  { opacity: 0, transform: `translateY(${AUTH.entrance.rise}px)` },
  { opacity: 1, transform: 'none' },
];
const fadeIn = [{ opacity: 0 }, { opacity: 1 }];
const fadeOut = [{ opacity: 1 }, { opacity: 0 }];

/** A notice rises 8 px and fades in on the layout spring (5.4). */
export const authRise = (node: unknown, reduced: boolean): void => {
  const e = el(node);
  if (e !== null) void gdAnimate(e, rise, spring('layout'), { reduced });
};

/** The entrance (7.1): the brand rises as the panel is dealt like a card. Reduced motion: neither. */
export const authDeal = (brand: unknown, panel: unknown, reduced: boolean): void => {
  const b = el(brand);
  const p = el(panel);
  if (reduced || b === null || p === null) return;
  void gdAnimate(b, rise, spring('layout'), { reduced });
  void gdAnimate(
    p,
    [
      {
        opacity: 0,
        transform: `translateY(${AUTH.entrance.dealY}) scale(${AUTH.entrance.dealScale})`,
      },
      { opacity: 1, transform: 'none' },
    ],
    { dur: GD_MS.card, ease: cssBezier(GD_BEZIER.card) },
    { reduced },
  );
};

/** The form's blocks fade in over 240 ms `linear`, 20 ms apart (7.1); 120 ms together under reduced motion. */
export const authFormArrive = (form: unknown, reduced: boolean): void => {
  const f = el(form);
  if (f === null) return;
  // The skeleton (hidden from assistive technology) is not a block of the form: it has its own fade.
  const blocks = Array.from(f.children).filter((el) => el.getAttribute('aria-hidden') !== 'true');
  blocks.forEach((block, i) => {
    void gdAnimate(
      block,
      fadeIn,
      { dur: AUTH.load.crossfadeMs, ease: 'linear', delay: i * AUTH.load.staggerMs },
      { reduced },
    );
  });
};

/** The skeleton fades out in place over 240 ms `linear` while the form arrives (7.1). */
export const authSkeletonLeave = (node: unknown, reduced: boolean): void => {
  const e = el(node);
  if (e !== null)
    void gdAnimate(
      e,
      fadeOut,
      { dur: AUTH.load.crossfadeMs, ease: 'linear', fill: 'both' },
      { reduced },
    );
};

/** The sentence changes (5.1): the old one out over 100 ms `linear`, the new one up 8 px on the control spring from 100 ms. */
export const authSentenceSwap = (old: unknown, next: unknown, reduced: boolean): void => {
  const o = el(old);
  const n = el(next);
  if (o === null || n === null) return;
  void gdAnimate(
    o,
    fadeOut,
    { dur: AUTH.sentence.outMs, ease: 'linear', fill: 'both' },
    { reduced },
  );
  void gdAnimate(n, rise, { ...spring('control'), delay: AUTH.sentence.outMs }, { reduced });
};

/** The brand moved by `dy` because the panel changed size: it rides the panel's layout spring (open point 16). */
export const authBrandRide = (brand: unknown, dy: number, reduced: boolean): void => {
  const b = el(brand);
  if (b === null || reduced || dy === 0) return;
  void gdAnimate(
    b,
    [{ transform: `translateY(${dy}px)` }, { transform: 'none' }],
    {
      dur: gdSpringCurve('layout').durationMs,
      ease: authRideEasing(
        gdSpringCurve('layout').points,
        CSS.supports('transition-timing-function', 'linear(0,1)'),
        gdSpringEasing('layout'),
      ),
      fill: 'none',
    },
    { reduced },
  );
};

/** The theme toggle's icon leaves or arrives (PR A5): a small turn and scale on `t-move` and `out`; reduced motion crossfades. */
export const authThemeSwap = (icon: unknown, role: AuthThemeRole, reduced: boolean): void => {
  const e = el(icon);
  if (e !== null)
    void gdAnimate(
      e,
      authThemeSwapFrames(role),
      { dur: AUTH_THEME_SWAP.ms, ease: AUTH_THEME_SWAP.ease },
      { reduced },
    );
};
