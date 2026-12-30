import { gdSpringCurve } from '@gymos/ui';

const IN = 'cubic-bezier(.5,0,.9,.4)';

export const gdDockAwayCss = (): string =>
  `@media (max-width:1023px){` +
  `[data-gd-nav]{transition:transform 492ms linear(${gdSpringCurve('layout').points.join(',')}),opacity 240ms,visibility 0s;}` +
  `[data-gd-nav][data-gd-away=on]{transform:translateY(calc(100% + 40px));opacity:0;visibility:hidden;transition:transform 180ms ${IN},opacity 180ms,visibility 0s 180ms;}` +
  `}` +
  `@media (max-width:1023px) and (prefers-reduced-motion:reduce){[data-gd-nav],[data-gd-nav][data-gd-away=on]{transform:none;transition:opacity 120ms,visibility 0s 120ms;}}`;
