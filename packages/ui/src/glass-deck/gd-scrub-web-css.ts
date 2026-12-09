import { cssBezier, GD_BEZIER, GD_MS } from './gd-motion';
import { GD_SCRUB } from './gd-scrub-maths';
import { gdSpringEasing } from './gd-spring-curve';

export const GD_SCRUB_STYLE_HREF = 'gd-scrub';

/**
 * The web transitions of the scrubber (9.19): the strip's fade, the thumb's width, opacity and colour, and the
 * bubble's opacity and scale. Components set the end values inline and add the class; `gd-rm` (reduced motion,
 * 10.6) cuts the size and scale changes and leaves opacity and colour fading over 120 ms.
 */
export const gdScrubWebCss = (): string => {
  const { show, thumb, bubble } = GD_SCRUB;
  const ease = cssBezier(GD_BEZIER.ease);
  const rm = `${GD_MS.reduced}ms linear`;
  return [
    `.gd-scrub{transition:opacity ${show.fadeMs}ms ${ease}}`,
    `.gd-rm.gd-scrub{transition:opacity ${rm}}`,
    `.gd-scrub-thumb{transition:width ${thumb.ms}ms ${ease},opacity ${thumb.ms}ms ${ease},background-color ${thumb.ms}ms ${ease}}`,
    `.gd-rm.gd-scrub-thumb{transition:opacity ${rm},background-color ${rm}}`,
    `.gd-scrub-bubble{transition:opacity ${bubble.fadeMs}ms ${ease},scale ${bubble.scaleMs}ms ${gdSpringEasing('control')}}`,
    `.gd-rm.gd-scrub-bubble{transition:opacity ${rm}}`,
  ].join('');
};
