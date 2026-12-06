import {
  cssBezier,
  GD_BEZIER,
  GD_MS,
  GD_PRESS_REDUCED_OPACITY,
  GD_PRESS_SCALE,
  scaleMs,
} from './gd-motion';

/** What a pressed or resting control looks like (10.3, 10.6): scale .96, or under reduced motion opacity .8 and no scale. */
export const gdPressLook = (pressed: boolean, reduced: boolean) =>
  reduced
    ? { scale: 1, opacity: pressed ? GD_PRESS_REDUCED_OPACITY : 1 }
    : { scale: pressed ? GD_PRESS_SCALE : 1, opacity: 1 };

/**
 * The CSS `transition` for the press (today.html lines 91 to 93, 412). In: 80 ms `ease-out`, both properties.
 * Out: transform over 420 ms on `spring` (the control spring's curve), opacity over 240 ms on `ease`.
 * Reduced motion transitions opacity only, over 120 ms.
 */
export const gdPressTransition = (
  pressed: boolean,
  reduced: boolean,
  spring: string,
  k = 1,
): string => {
  const easeOut = cssBezier(GD_BEZIER.easeOut);
  if (reduced) return `opacity ${GD_MS.reduced}ms ${pressed ? easeOut : cssBezier(GD_BEZIER.ease)}`;
  if (pressed) {
    const ms = `${scaleMs(GD_MS.press, k)}ms`;
    return `transform ${ms} ${easeOut}, opacity ${ms} ${easeOut}`;
  }
  return `transform ${scaleMs(GD_MS.release, k)}ms ${spring}, opacity ${scaleMs(GD_MS.move, k)}ms ${cssBezier(GD_BEZIER.ease)}`;
};

/**
 * The web press style. Opacity is left out at rest so the control's own opacity holds: a disabled
 * button sits at .4 (9.2) and this style comes last in its style list.
 */
export const gdPressWebStyle = (pressed: boolean, reduced: boolean, spring: string) => {
  const { scale, opacity } = gdPressLook(pressed, reduced);
  return {
    transform: scale === 1 ? 'none' : `scale(${scale})`,
    ...(opacity === 1 ? {} : { opacity }),
    transition: gdPressTransition(pressed, reduced, spring),
  };
};
