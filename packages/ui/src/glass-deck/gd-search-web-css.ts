import { cssBezier, GD_BEZIER, GD_MS } from './gd-motion';
import { GD_SEARCH } from './gd-search-spec';
import { gdSpringEasing } from './gd-spring-curve';

export const GD_SEARCH_STYLE_HREF = 'gd-search';

/**
 * The web transitions of the search plate (9.17): the clear button's fade and scale, the key cap's fade and the
 * well's fill. Components set the end value inline and add the class; `gd-rm` (reduced
 * motion, 10.6) leaves only a 120 ms opacity fade.
 */
export const gdSearchWebCss = (): string => {
  const { clear, keyCap, well } = GD_SEARCH;
  const ease = cssBezier(GD_BEZIER.ease);
  const rm = `${GD_MS.reduced}ms linear`;
  return [
    `.gd-search-clear{transition:opacity ${clear.fadeMs}ms ${ease},scale ${clear.scaleMs}ms ${gdSpringEasing('control')}}`,
    `.gd-rm.gd-search-clear{transition:opacity ${rm};scale:1!important}`,
    `.gd-search-key{transition:opacity ${keyCap.fadeMs}ms ${ease}}`,
    `.gd-rm.gd-search-key{transition:opacity ${rm}}`,
    `.gd-search-well{transition:background-color ${well.fillMs}ms ${ease}}`,
    `.gd-rm.gd-search-well{transition-duration:${GD_MS.reduced}ms}`,
  ].join('');
};
