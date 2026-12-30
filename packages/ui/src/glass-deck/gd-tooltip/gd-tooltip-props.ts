import type { ReactElement } from 'react';

export type GdTooltipProps = {
  /** The words shown. Also name the control: a tooltip is never its only name. */
  label: string;
  /** Where it opens first; it flips to the other side when there is no room, and shifts to stay in view. */
  side?: 'right' | 'left' | 'top' | 'bottom';
  /** The one control it labels: it takes the hover and focus handlers and a ref. */
  children: ReactElement;
};

/** The tooltip's look and timing (shared 9.33, added): the lens pill, 13/16 weight 500, 8 radius, 400 ms rest. */
export const GD_TOOLTIP = {
  /** Rest on the control this long (ms) before it opens, so passing the pointer over does not flash it. */
  delayMs: 400,
  /** Gap between the control and the tooltip, px. */
  offset: 10,
  padX: 10,
  padY: 6,
  radius: 8,
  fontSize: 13,
  lineHeight: 16,
  fontWeight: '500',
  zIndex: 100000,
} as const;
