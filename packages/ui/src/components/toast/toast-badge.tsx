'use client';

import { GdStatusDisc } from '../../glass-deck/gd-status-disc/gd-status-disc';
import type { GdStatus } from '../../glass-deck/gd-status-disc/gd-status-disc-props';
import { TOAST_LOOK } from '../toast-layout';

const { size, marginStart, marginEnd } = TOAST_LOOK.badge;

export const ToastBadge = ({ mark, top }: { mark: GdStatus; top: number }) => (
  <GdStatusDisc
    mark={mark}
    size={size}
    use="toast"
    margins={{ marginStart, marginEnd, marginTop: top }}
  />
);
