import type { GdTooltipProps } from './gd-tooltip-props';

/** Native has no hover or focus ring to rest on: the control is shown as it is. Web: `gd-tooltip.tsx`. */
export const GdTooltip = ({ children }: GdTooltipProps) => children;
