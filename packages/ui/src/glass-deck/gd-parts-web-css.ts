import { GD_SKELETON } from './gd-controls-spec';
import { cssBezier, GD_BEZIER, GD_MS } from './gd-motion';
import { GD_RING_MOTION } from './gd-ring-maths';
import { gdSpringEasing } from './gd-spring-curve';

export const GD_PARTS_STYLE_HREF = 'gd-parts';

/**
 * The web transitions of the Today shared parts (avatar token, focus lens, week ring arc). Components set the end value
 * inline and add the class; `gd-rm` (reduced motion, 10.6) turns every transition into a 120 ms linear
 * opacity fade with no scale or travel. `gd-breathe` is the waiting row's breath (9.8, 9.16): a CSS animation,
 * so every bar mounted in one commit breathes in phase; none under reduced motion.
 */
export const gdPartsWebCss = (): string => {
  const ease = cssBezier(GD_BEZIER.ease);
  const out = cssBezier(GD_BEZIER.out);
  const spring = gdSpringEasing('control');
  const rm = `${GD_MS.reduced}ms linear`;
  return [
    `.gd-fade{transition:opacity ${GD_MS.move}ms ${ease}}`,
    `.gd-badge{transition:opacity ${GD_MS.move}ms ${ease},transform ${GD_MS.move}ms ${ease}}`,
    `.gd-icon-in{transition:opacity ${GD_MS.move}ms ${ease},transform ${GD_MS.ui}ms ${spring}}`,
    `.gd-lens{transition:transform ${GD_MS.ui}ms ${spring},opacity ${GD_MS.move}ms ${ease}}`,
    `.gd-lens-cut{transition:opacity ${GD_MS.move}ms ${ease}}`,
    `.gd-ring-arc{transition:stroke-dashoffset ${GD_RING_MOTION.arcMs}ms ${out},stroke-width ${GD_RING_MOTION.strokeMs}ms ${out}}`,
    `.gd-rm.gd-ring-arc{transition:none}`,
    `.gd-rm.gd-fade,.gd-rm.gd-badge,.gd-rm.gd-icon-in,.gd-rm.gd-lens,.gd-rm.gd-lens-cut{transition:opacity ${rm}}`,
    `.gd-rm.gd-badge,.gd-rm.gd-icon-in{transform:none!important}`,
    `@keyframes gd-breathe{to{opacity:${GD_SKELETON.breathOpacity}}}`,
    `.gd-breathe{animation:gd-breathe ${GD_SKELETON.breathMs}ms ease-in-out infinite alternate}`,
    `.gd-rm.gd-breathe{animation:none}`,
  ].join('');
};
